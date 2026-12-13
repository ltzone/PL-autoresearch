// Both adapters speak GitHub Contents. Only GitHub holds the authoritative files.
export const collections = [
  'explorations',
  'runners',
  'tasks',
  'runs',
  'events',
  'interventions',
  'reviews',
]
export const emptyActivity = () =>
  Object.fromEntries(collections.map((k) => [k, []]))
export const now = () => new Date().toISOString()
export const uid = (prefix) => prefix + '-' + crypto.randomUUID()
export const active = (task) =>
  ['queued', 'running', 'waiting'].includes(task.status)
export const latest = (a, t) => a.runs.findLast((r) => r.task_id === t.id)
export const maxMinutes = 240
export const maxRounds = 24
export const timed = (t) => t.budget_minutes !== undefined
export function deadline(a, t) {
  if (!timed(t)) return Infinity
  check(
    Number.isInteger(t.budget_minutes) &&
      t.budget_minutes >= 1 &&
      t.budget_minutes <= maxMinutes,
    'Choose a whole number of minutes from 1 to ' + maxMinutes + '.',
  )
  const first = a.runs.find((r) => r.task_id === t.id)
  return first
    ? Date.parse(first.started_at) + t.budget_minutes * 60000
    : Infinity
}
const stopMessage = 'Stop requested by researcher.'
export const stopping = (a, t) =>
  timed(t) &&
  log(a, t).some((e) => e.kind === 'progress' && e.text === stopMessage)
export const lastReport = (a, t) =>
  log(a, t).findLast((e) => e.kind === (timed(t) ? 'finding' : 'result'))?.text
export const exploration = (a, t) =>
  a.explorations.find((e) => e.id === t.exploration_id)
export const log = (a, t) =>
  a.events.filter((e) =>
    a.runs.some((r) => r.id === e.run_id && r.task_id === t.id),
  )
export const reviewed = (a, t) =>
  a.reviews.findLast(
    (r) =>
      r.exploration_id === t.exploration_id &&
      (r.decision === 'archive' || r.decision === 'continue'),
  )?.decision === 'archive'
export const threadPrefix = 'T3 thread '
export function singleThread(a, t) {
  const run = latest(a, t)
  if (timed(t) || run?.harness !== 'T3 CLI') return null
  const record = a.events.findLast(
    (e) =>
      e.run_id === run.id &&
      e.kind === 'progress' &&
      e.text.startsWith(threadPrefix),
  )
  return record?.text.slice(threadPrefix.length) || null
}
export function check(ok, message) {
  if (!ok) throw Error(message)
}
export function event(a, run, kind, text) {
  const sequence =
    (a.events.findLast((e) => e.run_id === run.id)?.sequence || 0) + 1
  const e = { id: uid('evt'), run_id: run.id, sequence, at: now(), kind, text }
  a.events.push(e)
  return e
}
export function enqueue(
  a,
  b,
  ideaId,
  instruction,
  taskId = uid('task'),
  { minutes, parent } = {},
) {
  const existing = a.tasks.find((t) => t.id === taskId)
  if (existing) return existing
  const idea = b.ideas.find((i) => i.id === ideaId)
  check(idea, 'Unknown idea')
  check(
    !a.tasks.some((t) => active(t) && exploration(a, t)?.idea_id === idea.id),
    'This idea is already queued.',
  )
  if (parent) {
    const source = a.tasks.find((t) => t.exploration_id === parent)
    check(
      minutes !== undefined &&
        source &&
        !active(source) &&
        exploration(a, source)?.idea_id === ideaId &&
        lastReport(a, source),
      'Choose a prior report for this idea.',
    )
  }
  const exp = {
    id: uid('R'),
    idea_id: idea.id,
    question: idea.question,
    stage: 'E1',
    parent_ids: parent ? [parent] : [],
    outcome: 'undetermined',
  }
  const task = {
    id: taskId,
    kind: 'explore',
    status: 'queued',
    exploration_id: exp.id,
    input_revision: b.landscape.revision,
    instruction:
      instruction.trim() || 'Investigate the example and test the core claim.',
  }
  if (minutes !== undefined) {
    check(b.landscape.id !== 'smoke', 'Smoke tests are single runs only.')
    task.budget_minutes = minutes
    deadline(a, task)
  }
  a.explorations.push(exp)
  a.tasks.push(task)
  return task
}
export function decide(a, id, action, text = '') {
  const t = a.tasks.find((t) => t.id === id)
  check(t, 'Unknown task')
  if (action === 'stop') {
    check(
      timed(t) && ['running', 'waiting'].includes(t.status) && !stopping(a, t),
      'Cannot stop this task.',
    )
    event(a, latest(a, t), 'progress', stopMessage)
    if (t.status === 'waiting') t.status = 'cancelled'
  } else if (action === 'cancel') {
    check(t.status === 'queued', 'Only queued tasks can be cancelled.')
    t.status = 'cancelled'
  } else if (action === 'retry' || action === 'followup') {
    check(!timed(t), 'Start a new timed task with an explicit budget.')
    if (action === 'retry') {
      check(
        ['failed', 'interrupted', 'cancelled'].includes(t.status),
        'Cannot retry this task.',
      )
    } else {
      check(
        t.status === 'completed' && singleThread(a, t),
        'No completed T3 conversation.',
      )
      check(
        text.trim() && text.length <= 3000,
        'Enter a follow-up of up to 3000 characters.',
      )
    }
    check(
      !a.tasks.some(
        (x) =>
          active(x) && exploration(a, x)?.idea_id === exploration(a, t).idea_id,
      ),
      'Another attempt is active.',
    )
    if (action === 'followup') {
      if (reviewed(a, t))
        a.reviews.push({
          id: uid('review'),
          at: now(),
          exploration_id: t.exploration_id,
          decision: 'continue',
        })
      event(a, latest(a, t), 'response', text.trim())
    }
    t.status = 'queued'
  } else if (action === 'guide') {
    check(Date.now() < deadline(a, t), 'Time budget reached.')
    check(
      t.status === 'waiting' && text.trim(),
      'A waiting task and guidance are required.',
    )
    const checkpoint = log(a, t).findLast((e) => e.kind === 'checkpoint')
    check(checkpoint, 'Missing checkpoint')
    a.interventions.push({
      id: uid('note'),
      checkpoint_id: checkpoint.id,
      at: now(),
      text: text.trim(),
      origin: 'live',
      context: 'partial',
    })
    t.status = 'queued'
  } else {
    check(
      action === 'archive' && t.status === 'completed' && !reviewed(a, t),
      'Only new results can be archived.',
    )
    a.reviews.push({
      id: uid('review'),
      at: now(),
      exploration_id: t.exploration_id,
      decision: 'archive',
    })
  }
}
function encode(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value, null, 2) + '\n')
  check(
    bytes.length < 990000,
    'Activity file is full. Archive this landscape before adding more tasks.',
  )
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(binary)
}
function decode(file) {
  check(
    file.encoding === 'base64' && file.type === 'file',
    'Expected a small GitHub file.',
  )
  return JSON.parse(
    new TextDecoder().decode(
      Uint8Array.from(atob(file.content), (c) => c.charCodeAt(0)),
    ),
  )
}
export function workspace(repo, landscape, request) {
  check(
    /^[a-z0-9][\w.-]*\/[a-z0-9][\w.-]*$/i.test(repo) &&
      /^[a-z0-9][\w-]*$/i.test(landscape),
    'Check repository and landscape names.',
  )
  const root = 'repos/' + repo
  const base = root + '/contents/landscapes/' + landscape + '/'
  async function authorize() {
    const [user, metadata] = await Promise.all([request('user'), request(root)])
    check(
      metadata.private === true &&
        metadata.owner.id === user.id &&
        user.id &&
        !metadata.fork &&
        metadata.default_branch === 'main',
      'Select your own private, non-fork repository on main.',
    )
  }
  async function read(file) {
    const f = await request(base + file + '.json?ref=main')
    return { value: decode(f), sha: f.sha }
  }
  async function catalog() {
    await authorize()
    const { value: b } = await read('bundle')
    check(
      b.protocol_version === '1.0.0' &&
        b.landscape.id === landscape &&
        b.workspace.access === 'private',
      'Unexpected catalog identity or version.',
    )
    return b
  }
  async function activity() {
    const { value, sha } = await read('activity')
    check(
      collections.every((k) => Array.isArray(value[k])) &&
        Object.keys(value).length === collections.length,
      'Invalid activity file',
    )
    return { value, sha }
  }
  async function write(snapshot, change, message) {
    const value = structuredClone(snapshot.value)
    change(value)
    const reply = await request(base + 'activity.json', {
      branch: 'main',
      sha: snapshot.sha,
      message,
      content: encode(value),
    })
    return { value, sha: reply.content.sha }
  }
  return { catalog, activity, write, authorize }
}

export function browserRequest(token) {
  return async (path, body) => {
    const r = await fetch('https://api.github.com/' + path, {
      method: body ? 'PUT' : 'GET',
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/vnd.github+json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
    check(
      ![409, 422].includes(r.status),
      'State changed. Refresh before trying again.',
    )
    check(
      r.ok,
      'GitHub ' +
        r.status +
        ' · Check repository, token permissions and rate limit.',
    )
    return r.json()
  }
}

// Persist the provider IDs in v1 progress events. Keep old CLI reports readable.
export const turnPrefix = 'T3 turn · '
// The CLI returns a web URL. MCP can wrap a native deep link in Markdown.
export function t3WebLink(ref) {
  if (typeof ref?.link !== 'string') return null
  const target = ref.link.match(/\]\(([^()]+)\)$/)?.[1] ?? ref.link
  const match = target.match(
    /^(?:t3-thread:\/\/v2|https:\/\/app\.t3\.codes\/threads)\/([\w-]+)\/([\w.%:-]+)$/,
  )
  if (!match || !ref.threadId || ['.', '..'].includes(ref.threadId)) return null
  const id = encodeURIComponent(ref.threadId)
  if (match[2] !== ref.threadId && match[2] !== id) return null
  return 'https://app.t3.codes/threads/' + match[1] + '/' + id
}
export function t3Turn(a, t) {
  const e = log(a, t).findLast(
    (e) => e.kind === 'progress' && e.text.startsWith(turnPrefix),
  )
  if (!e) return null
  const ref = JSON.parse(e.text.slice(turnPrefix.length))
  check(
    ref.id === e.run_id && ref.threadId && ref.runId && ref.projectId,
    'Invalid T3 turn.',
  )
  return ref
}
