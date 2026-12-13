import { useState } from 'react'
import {
  Globe,
  BookOpen,
  Square,
  FilePenLine,
  LoaderCircle,
  Check,
  CornerDownRight,
  ExternalLink,
} from 'lucide-react'
import type { Activity, Message, Spec } from './model.ts'
import type { Outcome } from './runs.ts'
import { control } from './workspace.ts'
import './agent.css'

// Keep original evidence in the run record. Collapse tracking variants in the UI.
function sourceLinks(urls: string[] = []) {
  const links = new Set<string>()
  for (const url of urls) {
    try {
      const u = new URL(url)
      if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password) continue
      for (const key of Array.from(u.searchParams.keys()))
        if (key.startsWith('utm_')) u.searchParams.delete(key)
      links.add(u.href)
    } catch {
      continue
    }
  }
  return [...links]
}
function ActivityList({ events, zh }: { events: Activity[]; zh: boolean }) {
  return (
    <div className="agentEvents">
      {events.map((e, i) => {
        const links = sourceLinks(e.links)
        const [Icon, name] =
          e.name === 'search_web'
            ? [Globe, zh ? '联网搜索' : 'Web search']
            : e.name === 'search_literature'
              ? [BookOpen, zh ? '本地文献' : 'Local papers']
              : [FilePenLine, zh ? '规格提案' : 'Spec proposal']
        return (
          <div key={i}>
            <Icon />
            {name}
            {e.papers === 0 && (zh ? ' · 暂无论文' : ' · empty corpus')}
            {e.status === 'failed' ? (
              zh ? (
                ' · 未完成'
              ) : (
                ' · unavailable'
              )
            ) : e.status === 'done' ? (
              <Check />
            ) : null}
            {!!links.length && (
              <details>
                <summary>
                  {zh ? '查看来源' : 'Sources'} · {links.length}
                </summary>
                {links.map((url) => {
                  try {
                    const u = new URL(url)
                    return ['https:', 'http:'].includes(u.protocol) ? (
                      <a key={url} href={u.href} target="_blank" rel="noreferrer noopener">
                        {u.hostname}
                        {u.pathname.slice(0, 65)}
                        <ExternalLink />
                      </a>
                    ) : null
                  } catch {
                    return null
                  }
                })}
              </details>
            )}
          </div>
        )
      })}
    </div>
  )
}
export function AgentStatus({
  message: m,
  job,
  token,
  zh,
  review,
}: {
  message: Message
  job?: Outcome
  token: string
  zh: boolean
  review: () => void
}) {
  const [busy, setBusy] = useState(false),
    [note, setNote] = useState(''),
    [error, setError] = useState(''),
    [stopping, setStopping] = useState(false)
  const p = job?.progress
  const feedback = m.pending ? job?.steers : m.feedback
  const send = async (action: 'steer' | 'stop') => {
    setBusy(true)
    setError('')
    try {
      await control(token, m.runId ?? m.id, action, note.trim())
      if (action === 'stop') setStopping(true)
      else setNote('')
    } catch {
      setError(zh ? '未送达。请检查任务状态。' : 'Not delivered. Check the status of this turn.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      {feedback?.map((x) => (
        <div className="steer" key={x.id}>
          <CornerDownRight />
          {x.text}{' '}
          <small>
            {x.applied || p?.applied.includes(x.id)
              ? zh
                ? '已送达'
                : 'Applied'
              : m.pending
                ? zh
                  ? '发送中'
                  : 'Sending'
                : zh
                  ? '未送达'
                  : 'Not applied'}
          </small>
        </div>
      ))}
      {m.pending && (
        <div className="agentLive">
          <div className="line">
            <LoaderCircle className="spin" />
            <small role="status">
              {stopping || job?.cancelling
                ? zh
                  ? '正在停止…'
                  : 'Stopping…'
                : p
                  ? zh
                    ? 'Codex 正在研究'
                    : 'Codex working'
                  : zh
                    ? '正在启动 Codex…'
                    : 'Starting Codex…'}
            </small>
            <span className="spacer" />
            <button disabled={busy || stopping || !job || job.cancelling} onClick={() => send('stop')}>
              <Square />
              {zh ? '停止' : 'Stop'}
            </button>
          </div>
          <ActivityList events={p?.events ?? []} zh={zh} />
          {p?.preview && !m.opening && <div className="agentPreview">{p.preview}</div>}
          {!stopping && !job?.cancelling && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (note.trim() && !busy) void send('steer')
              }}
            >
              <input
                maxLength={3000}
                disabled={busy}
                aria-label={zh ? '追加指导' : 'Steer Codex'}
                placeholder={zh ? '在本轮追加指导…' : 'Guide this turn…'}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <button className="primary" disabled={!job || busy || !note.trim()}>
                {zh ? '追加' : 'Steer'}
              </button>
            </form>
          )}
          {error && <small role="alert">{error}</small>}
        </div>
      )}
      {m.agent && <ActivityList events={m.agent.events} zh={zh} />}
      {m.proposal &&
        (m.decision ? (
          <small>
            {m.decision === 'accepted'
              ? zh
                ? '已采纳提案'
                : 'Proposal accepted'
              : zh
                ? '已拒绝提案'
                : 'Proposal declined'}
          </small>
        ) : (
          <button className="reviewSpec" onClick={review}>
            <FilePenLine />
            {zh ? '审阅规格修改' : 'Review proposed changes'}
          </button>
        ))}
    </>
  )
}
export function Changes({
  base,
  next,
  stale,
  zh,
  decide,
}: {
  base: Spec
  next: Spec
  stale: boolean
  zh: boolean
  decide: (accept: boolean) => void
}) {
  return (
    <>
      {next.blocks.map((block) => {
        const old = base.blocks.find((x) => x.id === block.id)
        if (old && old.text === block.text && old.name === block.name) return null
        return (
          <section className="changeSet" key={block.id}>
            {old && (
              <del>
                {old.name}
                {'\n'}
                {old.text}
              </del>
            )}
            <ins>
              {block.name}
              {'\n'}
              {block.text}
            </ins>
          </section>
        )
      })}
      {stale && (
        <p>
          {zh
            ? '已存在较新版本。为避免覆盖编辑，请从原版本分支或重新请求修改。'
            : 'A newer version exists. Fork from the original or ask for an updated proposal.'}
        </p>
      )}
      <div className="end">
        <button onClick={() => decide(false)}>{zh ? '拒绝' : 'Decline'}</button>
        <button className="primary" disabled={stale} onClick={() => decide(true)}>
          {zh ? '采纳为新版本' : 'Accept as new version'}
        </button>
      </div>
    </>
  )
}
