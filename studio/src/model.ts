export type Target = { version: string; block: string; quote: string; start: number }
export type Block = { id: string; name: string; text: string; kind: 'rule' | 'text' }
export type Spec = { id: string; title: string; blocks: Block[]; change: string; at: string }
type Run = {
  runId?: string
  pending?: boolean
  failure?: string
  finished?: string
  model?: string
  tokens?: number
}
export type Steer = { id: string; text: string; at: string; applied?: boolean }
export type Activity = { name: string; status: string; at: string; links?: string[]; papers?: number }
export type Agent = {
  threadId: string
  turnId: string
  version: string
  action: string
  events: Activity[]
  steers: Steer[]
  skillHash: string
}
export type Message = Run & {
  engine?: 'codex' | 'responses'
  web?: boolean
  checkpoint?: string
  agent?: Agent
  feedback?: Steer[]
  proposal?: Spec
  decision?: 'accepted' | 'rejected'
  decidedAt?: string
  replyTo?: string
  id: string
  role: 'Expert' | 'Researcher'
  opening?: 'en' | 'zh'
  body: string
  at: string
  version: string
  target?: Target
  sample?: boolean
  channel: 'theory' | 'format'
}
export type Check = Run & {
  output?: string
  audit?: { ok: boolean; detail: string }
  id: string
  version: string
  message: string
  mode: 'Astra' | 'Lean'
  claim: string
  at: string
}
export type Branch = {
  customName?: boolean
  id: string
  name: string
  parent?: string
  forkAt?: string
  versions: Spec[]
  messages: Message[]
  checks: Check[]
  sample?: boolean
  drafts: Record<'format' | 'theory', { text: string; target?: Target }>
  style: { scale: number; spacing: number; labels: boolean }
}
export type Lab = { schema: 1; active: string; branches: Branch[]; revision: string }
export const key = 'forma-studio-v1'
export const uid = () => crypto.randomUUID()
export const now = () => new Date().toISOString()
const drafts = () => ({ theory: { text: '' }, format: { text: '' } })
export const latest = (b: Branch) => b.versions[b.versions.length - 1]
export function empty(
  name: string,
  question = 'Research question',
  change = 'Initial specification',
): Branch {
  return {
    id: uid(),
    name,
    drafts: drafts(),
    style: { scale: 100, spacing: 1.65, labels: true },
    checks: [],
    messages: [],
    versions: [
      {
        id: uid(),
        title: name,
        change,
        at: now(),
        blocks: [{ id: uid(), name: question, text: '', kind: 'text' }],
      },
    ],
  }
}
export function fork(b: Branch, name: string, version: string, message?: string): Branch {
  const end = b.versions.findIndex((v) => v.id === version)
  if (end < 0) throw Error('Unknown version')
  const versions = b.versions.slice(0, end + 1)
  const cut = message ? b.messages.findIndex((m) => m.id === message) + 1 : b.messages.length
  if (message && !cut) throw Error('Unknown message')
  const messages = b.messages.slice(0, cut).filter((m) => versions.some((v) => v.id === m.version))
  return structuredClone({
    ...b,
    id: uid(),
    name,
    parent: b.id,
    forkAt: message ?? version,
    messages: messages.map((m) => (m.pending ? { ...m, pending: false } : m)),
    versions,
    drafts: drafts(),
    checks: [],
  })
}
export function appendSpec(b: Branch, spec: Spec): Branch {
  return { ...b, versions: [...b.versions, { ...spec, id: uid(), at: now() }] }
}
export function reviewPacket(b: Branch, c: Check) {
  return {
    format: 'forma-verification/1',
    request: c,
    specification: b.versions.find((s) => s.id === c.version),
    source: b.messages.find((m) => m.id === c.message),
  }
}
export function exportBranch(b: Branch) {
  const { drafts: _, ...snapshot } = b
  return { format: 'forma-branch/1', exported: now(), branch: snapshot }
}
export function seed(): Lab {
  const b = empty('Lazy views')
  b.sample = true
  const spec: Spec = {
    id: uid(),
    title: 'Recursive opening',
    at: '2026-01-15T09:00:00Z',
    change: 'Single-owner dispatch',
    blocks: [
      {
        id: 'overview',
        kind: 'text',
        name: 'Overview',
        text: 'A lazy view delays the adaptation of a recursive value until an elimination demands it. We ask when a merge can forward that demand to a single branch.',
      },
      { id: 'left', kind: 'rule', name: 'U-MergeL', text: 'pT(v₁) <:₁ R\nv₁ ,, v₂ ▷ᴿ unfoldᴿ v₁' },
      {
        id: 'right',
        kind: 'rule',
        name: 'U-MergeR',
        text: 'pT(v₁) ⊀₁ R     pT(v₂) <:₁ R\nv₁ ,, v₂ ▷ᴿ unfoldᴿ v₂',
      },
      {
        id: 'dispatch',
        kind: 'text',
        name: 'Dispatch order',
        text: 'Prefer the left branch when both qualify. If neither branch qualifies, open the merged value jointly.',
      },
      {
        id: 'claim',
        kind: 'text',
        name: 'Open obligation',
        text: 'Does forwarding preserve the observable result of joint opening on every newly admitted input?',
      },
    ],
  }
  const revised = structuredClone(spec)
  revised.id = uid()
  revised.change = 'Use ordinary subtyping'
  revised.at = '2026-01-15T09:18:00Z'
  revised.blocks.forEach((x) => (x.text = x.text.replaceAll('<:₁', '<:').replaceAll('⊀₁', '⊀')))
  b.versions = [spec, revised]
  function msg(role: Message['role'], body: string, min: string, version: string): Message {
    return {
      id: uid(),
      role,
      body,
      at: '2026-01-15T09:' + min + ':00Z',
      version,
      channel: 'theory',
      sample: true,
    }
  }
  b.messages = [
    msg(
      'Expert',
      'Do we still need <:₁ in U-MergeL and U-MergeR? Could ordinary subtyping do the job?',
      '14',
      spec.id,
    ),
    msg(
      'Researcher',
      'For forwarding, the question is whether the whole branch can support the target R. Ordinary subtyping expresses exactly that requirement.\n\nIf a single component M of A satisfies M <: R, then A <: M and transitivity give us\n\nA <:₁ R   ⟹   A <: R\n\nThe converse need not hold. Several components of A may support R together. Those are the cases where the new rule can change the chosen branch.',
      '16',
      spec.id,
    ),
    msg('Expert', 'What do we need to check before accepting that change?', '17', spec.id),
    msg(
      'Researcher',
      'Compare the two evaluation paths on a merge that only qualifies under the weaker test. Does forwarding force a different computation than joint opening?\n\nI’ve marked this as an open obligation in the revised specification.',
      '18',
      revised.id,
    ),
  ]
  const sibling = fork(b, 'Single-owner dispatch', spec.id, b.messages[1].id)
  delete sibling.parent
  b.parent = sibling.id
  const alt = fork(sibling, 'Joint opening', spec.id)
  alt.messages.push(msg('Expert', 'What happens if we always open both branches?', '19', spec.id))
  return { schema: 1, active: b.id, revision: uid(), branches: [sibling, b, alt] }
}
