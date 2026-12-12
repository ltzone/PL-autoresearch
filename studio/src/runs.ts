import { applyOpening, projectPrompt } from './project.ts'
import { now, uid } from './model.ts'
import type { Branch, Check, Message, Agent, Activity, Steer, Spec } from './model.ts'

export type Result = {
  agent?: Agent
  proposal?: Spec
  output: string
  model: string
  tokens?: number
  audit?: { ok: boolean; detail: string }
}
export type Outcome = {
  progress?: { stage: string; events: Activity[]; preview: string; applied: string[] }
  cancelling?: boolean
  steers?: Steer[]
  status: 'done' | 'failed' | 'queued' | 'running'
  reason?: string
  result?: Result
  finished?: string
}
type Item = Message | Check
export function requestFor(branch: Branch, item: Item) {
  const check = 'claim' in item
  const spec = branch.versions.find((s) => s.id === item.version)
  if (!spec) throw Error('Unknown specification')
  const context = check
    ? branch.messages.filter((m) => m.id === item.message)
    : branch.messages
        .slice(0, branch.messages.indexOf(item))
        .filter((m) => m.channel === item.channel && !m.failure)
        .slice(-24)
  const question = check
    ? item.claim
    : item.opening
      ? projectPrompt(item.opening === 'zh')
      : item.target
        ? JSON.stringify({ quote: item.target, question: item.body })
        : item.body
  const agent = !check && item.channel === 'theory' && item.engine === 'codex'
  const prior = context.at(-1)
  const request = {
    ...(agent
      ? {
          engine: 'codex',
          web: !!item.web,
          opening: !!item.opening,
          previous: prior?.checkpoint ?? null,
        }
      : {}),
    id: item.runId ?? item.id,
    branch: branch.id,
    mode: check ? item.mode : item.channel,
    question,
    spec,
    context: context.map(({ role, body, target, version, id, model }) => ({
      id,
      role,
      body,
      target,
      version,
      model,
    })),
  }
  // Drop whole oldest turns before hitting the API byte cap. Never shorten a
  // quoted target, a verification source or a pinned specification.
  const encoder = new TextEncoder()
  while (!check && request.context.length && encoder.encode(JSON.stringify(request)).length >= 220000)
    request.context.shift()
  return request
}
export function applyOutcome(branch: Branch, id: string, job: Outcome): Branch {
  const update = {
    pending: false,
    failure: job.result ? undefined : job.reason || 'Request failed',
    finished: job.finished || now(),
  }
  if (branch.checks.some((c) => c.id === id && c.pending)) {
    return {
      ...branch,
      checks: branch.checks.map((c) => (c.id === id ? { ...c, ...update, ...job.result } : c)),
    }
  }
  const m = branch.messages.find((x) => x.id === id && x.pending)
  if (!m) return branch
  const messages = branch.messages.map((x) =>
    x === m ? { ...x, ...update, feedback: job.result?.agent?.steers ?? job.steers } : x,
  )
  const opening =
    job.result && m.opening ? applyOpening(branch, job.result.output, m.opening === 'zh') : undefined
  if (job.result)
    messages.push({
      id: uid(),
      role: 'Researcher',
      channel: m.channel,
      body: opening?.body ?? job.result.output,
      at: update.finished,
      version: opening?.version ?? m.version,
      model: job.result.model,
      replyTo: m.id,
      checkpoint: job.result.agent ? (m.runId ?? m.id) : undefined,
      agent: job.result.agent,
      proposal: job.result.proposal,
      tokens: job.result.tokens,
    })
  return { ...branch, versions: opening?.versions ?? branch.versions, messages }
}
