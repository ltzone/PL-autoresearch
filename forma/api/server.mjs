import { createServer } from 'node:http'
import { createHash, randomBytes } from 'node:crypto'
import { gzipSync, gunzipSync } from 'node:zlib'
import { Firestore } from '@google-cloud/firestore'
import { GoogleAuth } from 'google-auth-library'
import { generate, inputFor, source } from './researcher.mjs'

import { agentRequest, command, heartbeat, dispatchAgent } from './codex.mjs'
const db = new Firestore()
const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] })
const settings = JSON.parse(process.env.PROVIDER)
const project = 'pl-theory-vooidtos'
const queue = 'projects/' + project + '/locations/asia-east2/queues/forma'
const sha = (s) => createHash('sha256').update(s).digest('hex')
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/
const when = () => new Date().toISOString()
function check(ok, status = 400) {
  if (!ok) throw Object.assign(new Error(), { http: status })
}
const log = (e) =>
  console.error(
    JSON.stringify({ type: e.name, code: String(e.code || e.http || 'unknown').slice(0, 30) }),
  )
async function enqueue(path, ticket) {
  const client = await auth.getClient()
  await client.request({
    url: 'https://cloudtasks.googleapis.com/v2/' + queue + '/tasks',
    method: 'POST',
    data: {
      task: {
        dispatchDeadline: '1050s',
        httpRequest: {
          httpMethod: 'POST',
          url: process.env.API_URL + '/dispatch',
          headers: { 'Content-Type': 'application/json' },
          body: Buffer.from(JSON.stringify({ path, ticket })).toString('base64'),
        },
      },
    },
  })
}
async function verify(code) {
  const url = process.env.LEAN_URL
  const client = await auth.getIdTokenClient(url)
  const r = await client.request({
    url: url + '/check',
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    data: code,
    timeout: 65000,
  })
  return r.data
}
async function dispatch({ path, ticket }) {
  check(
    typeof path === 'string' &&
      /^users\/[a-f0-9]{64}\/runs\/[a-f0-9-]{36}$/.test(path) &&
      typeof ticket === 'string' &&
      ticket.length === 64,
    403,
  )
  const ref = db.doc(path)
  const job = await db.runTransaction(async (tx) => {
    const j = (await tx.get(ref)).data()
    check(j && j.ticket === sha(ticket), 403)
    if (j.status !== 'queued') return null
    if (j.cancel) {
      tx.update(ref, { status: 'failed', reason: 'Stopped', finished: when() })
      return null
    }
    tx.update(ref, { status: 'running', started: when() })
    return j
  })
  if (!job) return
  try {
    const request = JSON.parse(job.request)
    if (job.engine === 'codex') {
      await dispatchAgent({ ref, request, branch: job.branch, auth, ticket })
      return
    }
    const prompt = inputFor(request)
    let result = await generate(settings, job.model, prompt)
    if (request.mode === 'Lean') {
      let code = source(result.output)
      let report = await verify(code)
      if (!report.ok && code.length < 45000 && Date.now() - Date.parse(job.created) < 480000) {
        const repair = {
          ...prompt,
          input:
            prompt.input +
            '\nFix compilation errors, preserving the theorem statement.\n' +
            code +
            '\n' +
            report.detail,
        }
        try {
          const corrected = await generate(settings, job.model, repair)
          const next = source(corrected.output)
          const checked = await verify(next)
          if (checked.ok) {
            code = next
            report = checked
          }
          result.tokens = (result.tokens || 0) + (corrected.tokens || 0)
        } catch (e) {
          log(e)
        }
      }
      result = { ...result, output: code, audit: report }
    }
    await ref.update({ status: 'done', result, finished: when() })
  } catch (e) {
    log(e)
    const reason = /^Model HTTP \d+$/.test(e.message)
      ? e.message
      : 'The model or checker could not finish.'
    await ref.update({ status: 'failed', reason, finished: when() })
  }
}
async function read(req) {
  let s = ''
  req.setEncoding('utf8')
  for await (const chunk of req) {
    s += chunk
    check(s.length < 4000000, 413)
  }
  try {
    return JSON.parse(s || '{}')
  } catch {
    check(false)
  }
}
async function serve(req) {
  const url = new URL(req.url, 'http://localhost')
  const route = req.method + ' ' + url.pathname
  if (route === 'POST /bridge') return heartbeat(db, await read(req))
  if (route === 'POST /dispatch') {
    await dispatch(await read(req))
    return { ok: true }
  }
  const token = req.headers.authorization || ''
  check(/^Bearer forma_[a-f0-9]{64}$/.test(token), 401)
  const user = sha(token.slice(7))
  check((await db.doc('invites/' + user).get()).data()?.active === true, 403)
  const ref = db.doc('users/' + user)
  if (route === 'POST /api/control') return command(db, ref, await read(req))
  if (route === 'GET /api/workspace') {
    const data = (await ref.get()).data()
    return {
      lab: data ? JSON.parse(gunzipSync(data.payload.toBuffer?.() ?? data.payload).toString()) : null,
      codex: !!process.env.CODEX_URL,
      alias: user.slice(0, 10),
      model: settings.model,
    }
  }
  if (route === 'PUT /api/workspace') {
    const { lab, base } = await read(req)
    check(
      lab?.schema === 1 &&
        uuid.test(lab.revision) &&
        Array.isArray(lab.branches) &&
        lab.branches.some((x) => x.id === lab.active),
    )
    check(lab.branches.every((x) => !x.drafts))
    const payload = gzipSync(JSON.stringify(lab))
    check(payload.length < 850000, 413)
    await db.runTransaction(async (tx) => {
      const prev = (await tx.get(ref)).data()?.revision ?? null
      if (prev === lab.revision) return
      check(prev === base, 409)
      tx.set(ref, { revision: lab.revision, payload, updated: when() })
    })
    return { ok: true }
  }
  if (route === 'POST /api/runs') {
    const body = await read(req)
    const { id, branch, mode, question, context, spec } = body
    check(
      uuid.test(id) &&
        uuid.test(branch) &&
        typeof question === 'string' &&
        Array.isArray(context) &&
        context.length <= 24,
    )
    const job = { mode, question, context, spec, ...agentRequest(body) }
    if (job.engine)
      check(process.env.CODEX_URL && Array.isArray(spec?.blocks) && uuid.test(spec.id), 400)
    try {
      inputFor(job)
    } catch {
      check(false)
    }
    const request = JSON.stringify(job)
    check(Buffer.byteLength(request) < 220000, 413)
    const ticket = randomBytes(32).toString('hex')
    const run = ref.collection('runs').doc(id)
    const model = mode === 'Lean' ? 'gpt-6.2-sol' : mode === 'Astra' ? 'gpt-6.2-astra' : settings.model
    const created = when()
    const counter = ref.collection('limits').doc(created.slice(0, 10))
    const fresh = await db.runTransaction(async (tx) => {
      const prev = (await tx.get(run)).data()
      if (prev) {
        check(prev.request === request && prev.branch === branch, 409)
        return false
      }
      const n = (await tx.get(counter)).data()?.n || 0
      check(n < 100, 429)
      tx.set(counter, { n: n + 1 })
      tx.create(run, {
        created,
        request,
        branch,
        mode,
        model,
        status: 'queued',
        ticket: sha(ticket),
        engine: job.engine || 'responses',
        protocol: job.engine ? 2 : 1,
      })
      return true
    })
    if (fresh)
      try {
        await enqueue(run.path, ticket)
      } catch (e) {
        log(e)
        await db.runTransaction(async (tx) => {
          if ((await tx.get(run)).data()?.status === 'queued')
            tx.update(run, { status: 'failed', reason: 'Queue unavailable', finished: when() })
        })
      }
    return { id }
  }
  if (route === 'GET /api/run') {
    const id = url.searchParams.get('id')
    check(uuid.test(id))
    const data = (await ref.collection('runs').doc(id).get()).data()
    check(data, 404)
    const { status, result, created, finished, reason, mode, model } = data
    if (['running', 'queued'].includes(status) && Date.now() - Date.parse(created) > 1200000)
      return { status: 'failed', reason: 'Job timed out' }
    return {
      status,
      result,
      created,
      finished,
      reason,
      model,
      mode,
      progress: status === 'running' ? data.progress : null,
      steers: data.feedback || data.steers,
      cancelling: !!data.cancel,
    }
  }
  check(false, 404)
}
createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('Content-Type', 'application/json')
  try {
    const value = await serve(req)
    res.end(JSON.stringify(value))
  } catch (e) {
    if (!e.http) log(e)
    res.writeHead(e.http || 500)
    res.end('{"error":"Request declined"}')
  }
}).listen(process.env.PORT || 8080, '0.0.0.0')
