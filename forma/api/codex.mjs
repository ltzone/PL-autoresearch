import { createHash } from 'node:crypto'
const digest = (t) => createHash('sha256').update(t).digest('hex')
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/
function check(ok, http = 400) {
  if (!ok) throw Object.assign(Error('Rejected'), { http })
}
export function agentRequest(body) {
  if (body.mode !== 'theory' || body.engine !== 'codex') return {}
  check(body.previous == null || uuid.test(body.previous))
  return {
    engine: 'codex',
    previous: body.previous || null,
    web: body.web === true,
    opening: body.opening === true,
  }
}
// The private worker only receives a capability for this single run. No database identity.
export async function heartbeat(db, { path, ticket, progress }) {
  check(
    /^users\/[a-f0-9]{64}\/runs\/[a-f0-9-]{36}$/.test(path) &&
      typeof ticket === 'string' &&
      ticket.length === 64,
    403,
  )
  const ref = db.doc(path)
  const job = (await ref.get()).data()
  check(job && job.ticket === digest(ticket) && job.engine === 'codex', 403)
  if (job.status !== 'running') return { cancel: true }
  check(JSON.stringify(progress).length <= 80000)
  if (JSON.stringify(job.progress) !== JSON.stringify(progress)) await ref.update({ progress })
  return { cancel: !!job.cancel, steers: job.steers || [] }
}
export async function command(db, ref, { id, action, text, eventId }) {
  check(uuid.test(id) && uuid.test(eventId) && ['steer', 'stop'].includes(action))
  if (action === 'steer') check(typeof text === 'string' && text.trim() && text.length <= 3000)
  const target = ref.collection('runs').doc(id)
  return db.runTransaction(async (tx) => {
    const job = (await tx.get(target)).data()
    check(job && job.engine === 'codex', 404)
    const steers = job.steers || []
    if (steers.some((x) => x.id === eventId) || job.cancel === eventId) return { ok: true }
    check(['queued', 'running'].includes(job.status) && !job.cancel, 409)
    if (action === 'stop') tx.update(target, { cancel: eventId })
    else {
      check(steers.length < 6, 429)
      tx.update(target, { steers: [...steers, { id: eventId, text, at: new Date().toISOString() }] })
    }
    return { ok: true }
  })
}
export async function dispatchAgent({ ref, request, branch, ticket, auth }) {
  const url = process.env.CODEX_URL
  const client = await auth.getIdTokenClient(url)
  let previous,
    fork = false
  if (request.previous) {
    const prev = (
      await ref.parent.doc(request.previous).collection('private').doc('checkpoint').get()
    ).data()
    previous = prev?.state
    fork = !!prev && prev.branch !== branch
  }
  const { data } = await client.request({
    url: url + '/turn',
    method: 'POST',
    timeout: 825000,
    retry: false,
    data: { path: ref.path, ticket, job: request, previous, fork },
  })
  const finished = new Date().toISOString()
  const batch = ref.firestore.batch()
  if (data.state) batch.set(ref.collection('private').doc('checkpoint'), { state: data.state, branch })
  const latest = (await ref.get()).data()
  const applied = data.result?.agent?.applied || data.progress?.applied || []
  const steers = (latest.steers || []).map((x) => ({ ...x, applied: applied.includes(x.id) }))
  if (data.cancelled || latest.cancel) {
    batch.update(ref, {
      status: 'failed',
      reason: 'Stopped',
      finished,
      progress: null,
      feedback: steers,
    })
  } else {
    check(data.result?.agent && data.result.output, 502)
    const result = { ...data.result, agent: { ...data.result.agent, steers } }
    batch.update(ref, { status: 'done', result, finished, progress: null })
  }
  await batch.commit()
}
