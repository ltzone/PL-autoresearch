import { empty, uid, type Lab } from './model.ts'
import type { Outcome, requestFor } from './runs.ts'

export type Connection = {
  codex?: boolean
  token: string
  alias: string
  model: string
  lab: Lab
  base: string | null
}
export class CloudError extends Error {
  status: number
  constructor(status: number) {
    super('HTTP ' + status)
    this.status = status
  }
}
async function api<T>(
  token: string,
  path: string,
  body?: unknown,
  method = body ? 'POST' : 'GET',
): Promise<T> {
  const response = await fetch('/api/' + path, {
    method,
    cache: 'no-store',
    redirect: 'error',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(45000),
  })
  if (!response.ok) throw new CloudError(response.status)
  return response.json()
}
export async function connect(token: string, zh: boolean): Promise<Connection> {
  const data = await api<Pick<Connection, 'model' | 'alias'> & { lab: Lab | null }>(token, 'workspace')
  const branch = zh ? empty('研究笔记', '研究问题', '初始版本') : empty('Research notes')
  const lab: Lab = data.lab ?? { schema: 1, active: branch.id, revision: uid(), branches: [branch] }
  // Recorded with the first save after the mandatory research-use checkbox.
  Object.assign(lab, {
    notice: { version: 2, language: zh ? 'zh' : 'en', acceptedAt: new Date().toISOString() },
  })
  for (const b of lab.branches) b.drafts = { theory: { text: '' }, format: { text: '' } }
  return { ...data, lab, token, base: data.lab?.revision ?? null }
}
export function snapshot(lab: Lab) {
  return { ...lab, branches: lab.branches.map(({ drafts: _, ...branch }) => branch) }
}
export async function persist(connection: Connection, lab: Lab) {
  const body = { lab: snapshot(lab), base: connection.base }
  await retry(() => api(connection.token, 'workspace', body, 'PUT'))
  connection.base = lab.revision
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
async function retry<T>(fn: () => Promise<T>) {
  for (let i = 0; ; i++) {
    try {
      return await fn()
    } catch (e) {
      if (i >= 2 || (e instanceof CloudError && e.status < 500)) throw e
      await wait(1500 * (i + 1))
    }
  }
}
export async function run(
  token: string,
  request: ReturnType<typeof requestFor>,
  signal: AbortSignal,
  onStatus?: (job: Outcome) => void,
): Promise<Outcome> {
  await retry(() => api(token, 'runs', request))
  while (!signal.aborted) {
    await wait(document.hidden ? 10000 : request.engine ? 1900 : 4000)
    signal.throwIfAborted()
    const job = await retry(() => api<Outcome>(token, 'run?id=' + request.id))
    onStatus?.(job)
    if (job.status === 'failed' || job.status === 'done') return job
  }
  throw Error('Signed out')
}

export async function control(token: string, id: string, action: 'stop' | 'steer', text = '') {
  const body = { id, action, text, eventId: crypto.randomUUID() }
  await retry(() => api(token, 'control', body))
}
