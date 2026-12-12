import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Send,
  Globe,
  BookOpen,
  Braces,
  Check as Tick,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Copy,
  Download,
  FileText,
  GitBranch,
  GitCompare,
  GitFork,
  History,
  ListChecks,
  MessageCircle,
  MessageSquarePlus,
  Minus,
  PanelLeft,
  PanelRight,
  Pencil,
  Plus,
  Quote,
  RotateCcw,
  Sigma,
  SlidersHorizontal,
  Type,
  X,
} from 'lucide-react'
import type { Branch, Block, Check, Lab, Message, Spec, Target } from './model.ts'
import { appendSpec, exportBranch, fork, key, latest, now, reviewPacket, seed, uid } from './model.ts'
import '@fontsource/source-serif-4/latin-400.css'
import '@fontsource/source-serif-4/latin-600.css'
import { Language, useText, localizedExamples } from './locale.ts'
import { Preferences, usePreferences } from './preferences.tsx'
import './style.css'
import { NewProject } from './NewProject.tsx'

import { CloudPanel } from './CloudPanel.tsx'
import { type Connection, CloudError, persist, run } from './workspace.ts'
import { AgentStatus, Changes } from './Agent.tsx'
import { requestFor, applyOutcome, type Outcome } from './runs.ts'

type Channel = 'theory' | 'format'
type Dialog =
  | { type: 'new' | 'fork' | 'rename'; version?: string; message?: string }
  | { type: 'proposal'; id: string }
  | { type: 'edit'; spec: Spec }
  | { type: 'verify'; message: Message; mode: Check['mode'] }
  | { type: 'cloud' | 'about' | 'versions' | 'jobs' | 'compare' | 'comments' | 'paste' }
const Icon = ({ label, on, children }: { label: string; on: () => void; children: React.ReactNode }) => (
  <button className="icon" title={label} aria-label={label} onClick={on}>
    {children}
  </button>
)
const logo = <span className="logo">λ</span>
const ts = (at: string) =>
  new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
function download(name: string, obj: unknown) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }))
  a.download = name + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
function initial(): Lab {
  try {
    const stored = localStorage.getItem(key)
    if (stored) return JSON.parse(stored)
  } catch {}
  return seed()
}
function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: React.ReactNode
}) {
  const t = useText()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog ref={ref} onCancel={close}>
      <header>
        <strong>{title}</strong>
        <Icon label={t('Close')} on={close}>
          <X />
        </Icon>
      </header>
      {children}
    </dialog>
  )
}

function DocBlock({ block, number, show }: { block: Block; number: number; show: boolean }) {
  const t = useText()
  const [premise, ...rest] = block.text.split('\n')
  return (
    <div className={'block ' + block.kind} data-block={block.id}>
      {block.kind === 'rule' ? (
        <>
          {show && <small>{block.name}</small>}
          <div className="fraction">
            <div>{premise || '—'}</div>
            <div>{rest.join('\n')}</div>
          </div>
        </>
      ) : (
        <>
          <h3>
            <span>{number}.</span> {block.name}
          </h3>
          <p>{block.text || t('Use Edit to write this section.')}</p>
        </>
      )}
    </div>
  )
}

function SpecEditor({ base, save }: { base: Spec; save: (spec: Spec) => void }) {
  const t = useText()
  const [doc, setDoc] = useState({ ...base, change: '' })
  const edit = (i: number, delta: Partial<Block>) =>
    setDoc({ ...doc, blocks: doc.blocks.map((b, j) => (j === i ? { ...b, ...delta } : b)) })
  const add = (kind: Block['kind']) =>
    setDoc({ ...doc, blocks: [...doc.blocks, { id: uid(), kind, name: '', text: '' }] })
  const valid =
    doc.title.trim() &&
    doc.blocks.length &&
    doc.blocks.every(
      (b) =>
        b.name.trim() &&
        b.text.trim() &&
        (b.kind === 'text' || b.text.split('\n').slice(1).join('').trim()),
    )
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) save({ ...doc, change: doc.change.trim() || t('Edited specification') })
      }}
    >
      <label>
        {t('Title')}
        <input required value={doc.title} onChange={(e) => setDoc({ ...doc, title: e.target.value })} />
      </label>
      {doc.blocks.map((b, i) => (
        <section className="editBlock" key={b.id}>
          <div className="line">
            <span>
              {b.kind === 'rule' ? t('Rule · premise on line 1, conclusion below') : t('Section')}
            </span>
            <button
              type="button"
              onClick={() => setDoc({ ...doc, blocks: doc.blocks.filter((x) => x.id !== b.id) })}
            >
              {t('Remove')}
            </button>
          </div>
          <input
            aria-label={t('Block title')}
            placeholder={t('Name')}
            value={b.name}
            onChange={(e) => edit(i, { name: e.target.value })}
          />
          <textarea
            rows={3}
            placeholder={t('Unicode text')}
            value={b.text}
            onChange={(e) => edit(i, { text: e.target.value })}
          />
        </section>
      ))}
      <div className="tools">
        <button type="button" onClick={() => add('text')}>
          <Plus /> {t('Section')}
        </button>
        <button type="button" onClick={() => add('rule')}>
          <Plus /> {t('Rule')}
        </button>
      </div>
      <label>
        {t('Version note')}
        <input
          placeholder={t('Summarize this change')}
          value={doc.change}
          onChange={(e) => setDoc({ ...doc, change: e.target.value })}
        />
      </label>
      <div className="end">
        <button className="primary" disabled={!valid}>
          {t('Save new version')}
        </button>
      </div>
    </form>
  )
}

function Root() {
  const prefs = usePreferences()
  const [cloud, change] = useState<Connection>()
  return (
    <Language.Provider value={prefs.settings.lang}>
      <App key={cloud?.alias ?? 'local'} {...prefs} cloud={cloud} switchCloud={change} />
    </Language.Provider>
  )
}
function App({
  cloud,
  switchCloud,
  ...prefs
}: ReturnType<typeof usePreferences> & {
  cloud?: Connection
  switchCloud: (value?: Connection) => void
}) {
  const zh = prefs.settings.lang === 'zh'
  const example = localizedExamples(prefs.settings.lang)
  const t = useText()
  const [lab, setLab] = useState(() => cloud?.lab ?? initial())
  const [mode, setMode] = useState<'codex' | 'responses'>(cloud?.codex ? 'codex' : 'responses')
  const [web, setWeb] = useState(false)
  const [activity, setActivity] = useState<Record<string, Outcome>>({})
  const latestLab = useRef(lab)
  const writes = useRef(Promise.resolve())
  const [saving, setSaving] = useState(false)
  const jobs = useRef(new Set<string>())
  const abort = useRef(new AbortController())
  useEffect(() => () => abort.current.abort(), [])
  const [mobile, setMobile] = useState<'chat' | 'doc' | 'tree'>('chat')
  const [left, setLeft] = useState(true),
    [right, setRight] = useState(true)
  const [dialog, open] = useState<Dialog | null>(null)
  const [format, setFormat] = useState(false)
  const [version, setVersion] = useState('')
  const [width, setWidth] = useState(45)
  const [error, fail] = useState('')
  const [tip, notify] = useState('')
  const [selection, select] = useState<Target>()
  const [focus, setFocus] = useState('')
  const chat = useRef<HTMLDivElement>(null),
    paper = useRef<HTMLDivElement>(null)
  const b = lab.branches.find((x) => x.id === lab.active)!
  const spec = example.spec(b.versions.find((x) => x.id === version) ?? latest(b))
  const idx = (v: string) => b.versions.findIndex((s) => s.id === v) + 1
  const current = spec.id === latest(b).id
  const previous = idx(spec.id) > 1 ? example.spec(b.versions[idx(spec.id) - 2]) : undefined
  const comments = b.messages.filter((m) => m.target)

  useEffect(() => {
    if (!cloud || (!saving && !error)) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [cloud, saving, error])

  const update = (next: Lab, draftOnly = false) => {
    if (cloud) {
      const data = draftOnly ? next : { ...next, revision: uid() }
      latestLab.current = data
      setLab(data)
      if (draftOnly) return
      setSaving(true)
      const write = (writes.current = writes.current.then(() => persist(cloud, data)))
      write.then(
        () => {
          if (writes.current === write) setSaving(false)
        },
        (e) => {
          setSaving(false)
          fail(
            e instanceof CloudError && e.status === 409
              ? t('Changed in another tab. Export this branch if needed, then reload.')
              : t('Storage unavailable. Export to keep your work.'),
          )
        },
      )
      return
    }
    try {
      const saved = localStorage.getItem(key)
      if (saved && JSON.parse(saved).revision !== lab.revision) {
        fail(t('Changed in another tab. Export this branch if needed, then reload.'))
        return
      }
      const data = { ...next, revision: uid() }
      localStorage.setItem(key, JSON.stringify(data))
      fail('')
      setLab(data)
    } catch {
      setLab(next)
      fail(t('Storage unavailable. Export to keep your work.'))
    }
  }
  useEffect(() => {
    if (!cloud) return
    const { signal } = abort.current
    for (const branch of lab.branches) {
      for (const item of [...branch.messages, ...branch.checks]) {
        const id = item.runId ?? item.id
        if (!item.pending || jobs.current.has(id)) continue
        jobs.current.add(id)
        void writes.current
          .then(async () => {
            const request = requestFor(branch, item)
            const job = await run(cloud.token, request, signal, (value) => {
              if (!signal.aborted && item.pending && 'channel' in item && item.engine === 'codex')
                setActivity((old) => {
                  const next = { ...old }
                  if (value.status === 'done' || value.status === 'failed') delete next[id]
                  else next[id] = value
                  return next
                })
            }).catch((e) => ({
              status: 'failed' as const,
              reason:
                e instanceof CloudError
                  ? e.status === 429
                    ? zh
                      ? '已达到今日上限'
                      : 'Daily job limit reached'
                    : e.status === 413
                      ? zh
                        ? '请求过长，请缩短问题或文档'
                        : 'Request too large. Shorten the question or document.'
                      : e.message
                  : zh
                    ? '连接中断'
                    : 'Connection lost',
            }))
            if (signal.aborted) return
            const current = latestLab.current
            update({
              ...current,
              branches: current.branches.map((x) =>
                x.id === branch.id ? applyOutcome(x, item.id, job) : x,
              ),
            })
          })
          .catch(() => fail(t('Storage unavailable. Export to keep your work.')))
      }
    }
  }, [lab, cloud])
  const patch = (delta: Partial<Branch>) =>
    update(
      { ...lab, branches: lab.branches.map((x) => (x.id === b.id ? { ...x, ...delta } : x)) },
      Object.keys(delta).every((k) => k === 'drafts'),
    )
  const choose = (id: string, add?: Branch) => {
    setWeb(false)
    update({ ...lab, active: id, branches: add ? [...lab.branches, add] : lab.branches })
    setVersion('')
    setMobile('chat')
    setFormat(false)
    select(undefined)
    setFocus('')
    open(null)
  }
  useEffect(() => {
    if (tip) {
      const timer = setTimeout(() => notify(''), 3000)
      return () => clearTimeout(timer)
    }
  }, [tip])
  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight
  }, [b.id, b.messages.length, mobile])
  useEffect(() => {
    select(undefined)
    if (paper.current) paper.current.scrollTop = 0
  }, [spec.id, b.id])
  function locate(v: string, id = '') {
    setRight(true)
    setMobile('doc')
    setVersion(v)
    open(null)
    setFormat(false)
    setFocus(id)
    requestAnimationFrame(() =>
      document.querySelector('[data-block="' + id + '"]')?.scrollIntoView({ block: 'center' }),
    )
  }
  function watchSelection() {
    const s = window.getSelection()
    if (!s?.rangeCount || s.isCollapsed) return select(undefined)
    const range = s.getRangeAt(0)
    const root = range.startContainer.parentElement?.closest<HTMLElement>('[data-block]')
    if (!root?.contains(range.endContainer)) return select(undefined)
    const prefix = range.cloneRange()
    prefix.selectNodeContents(root)
    prefix.setEnd(range.startContainer, range.startOffset)
    select({
      block: root.dataset.block!,
      quote: range.toString(),
      start: prefix.toString().length,
      version: spec.id,
    })
  }
  function draft(ch: Channel, delta: Partial<Branch['drafts']['theory']>) {
    patch({ drafts: { ...b.drafts, [ch]: { ...b.drafts[ch], ...delta } } })
  }
  function anchor(ch: Channel) {
    draft(ch, { target: selection })
    window.getSelection()?.removeAllRanges()
    select(undefined)
    if (ch === 'format') {
      setFormat(true)
      setMobile('doc')
    } else setMobile('chat')
    requestAnimationFrame(() => document.getElementById(ch)?.focus())
  }
  const waiting = (ch: Channel) => b.messages.some((m) => m.channel === ch && m.pending)
  function pending(m: Message) {
    if (m.pending && m.engine === 'codex') return null
    if (m.pending && m.opening)
      return <small role="status">{t('Preparing the project overview and first question…')}</small>
    if (m.pending) return <small role="status">{zh ? '正在生成…' : 'Working…'}</small>
    if (m.failure)
      return (
        <div className="runError">
          {m.failure}{' '}
          <button
            disabled={waiting(m.channel)}
            onClick={() =>
              patch({
                messages: b.messages.map((x) =>
                  x.id === m.id ? { ...x, pending: true, runId: uid(), failure: undefined } : x,
                ),
              })
            }
          >
            {zh ? '重试' : 'Retry'}
          </button>
        </div>
      )
    return null
  }
  function send(channel: Channel, pasted?: string) {
    const d = b.drafts[channel]
    const body = (pasted ?? d.text).trim()
    if (!body || (!pasted && waiting(channel))) return
    const target = pasted ? undefined : d.target
    const m: Message = {
      id: uid(),
      at: now(),
      body,
      pending: cloud && !pasted ? true : undefined,
      ...(cloud?.codex && !pasted && channel === 'theory'
        ? { engine: mode, web: mode === 'codex' && web }
        : {}),
      role: pasted ? 'Researcher' : 'Expert',
      channel,
      target,
      version: target?.version ?? spec.id,
    }
    patch({
      messages: [...b.messages, m],
      drafts: pasted ? b.drafts : { ...b.drafts, [channel]: { text: '' } },
    })
    if (channel === 'format')
      requestAnimationFrame(() =>
        document.getElementById('format')?.scrollIntoView({ block: 'nearest' }),
      )
    open(null)
  }
  function composer(ch: Channel) {
    const d = b.drafts[ch]
    return (
      <div className="composer">
        {ch === 'theory' && cloud?.codex && (
          <div className="modeRow">
            <button aria-pressed={mode === 'codex'} onClick={() => setMode('codex')}>
              Codex · PL
            </button>
            <button
              aria-pressed={mode === 'responses'}
              onClick={() => {
                setMode('responses')
                setWeb(false)
              }}
            >
              {zh ? '普通对话' : 'Chat'}
            </button>
            {mode === 'codex' && (
              <button
                aria-pressed={web}
                title={
                  zh ? '允许当前分支发送公开搜索关键词' : 'Allow public search queries for this session'
                }
                onClick={() => setWeb(!web)}
              >
                <Globe />
                {zh ? (web ? '联网已开启' : '联网搜索') : web ? 'Web on' : 'Web search'}
              </button>
            )}
          </div>
        )}
        {d.target && (
          <div className="line quote">
            <Quote />{' '}
            <span>
              v{idx(d.target.version)} · {d.target.quote}
            </span>
            <Icon label={t('Remove quote')} on={() => draft(ch, { target: undefined })}>
              <X />
            </Icon>
          </div>
        )}
        <textarea
          id={ch}
          rows={ch === 'format' ? 2 : 3}
          value={d.text}
          onChange={(e) => draft(ch, { text: e.target.value })}
          placeholder={
            ch === 'theory' ? t('Add a question or design note…') : t('Add a layout or notation note…')
          }
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              send(ch)
            }
          }}
        />
        <div className="line">
          {ch === 'theory' ? (
            <button onClick={() => open({ type: 'paste' })} title={t('Add an existing model response')}>
              <Plus /> {t('Paste reply')}
            </button>
          ) : (
            <small>{t('Formatting notes only')}</small>
          )}
          <span className="spacer" />
          <small>
            {cloud ? (waiting(ch) ? (zh ? '正在生成…' : 'Working…') : cloud.model) : t('Local only')}
          </small>
          <button
            className="primary arrow"
            aria-label={
              cloud
                ? zh
                  ? '发送'
                  : 'Send'
                : t(ch === 'theory' ? 'Save theory note' : 'Save format note')
            }
            disabled={!d.text.trim() || waiting(ch)}
            onClick={() => send(ch)}
          >
            <Send />
          </button>
        </div>
      </div>
    )
  }
  function quoted(m: Message) {
    const a = m.target
    if (!a) return null
    return (
      <button className="citation" onClick={() => locate(a.version, a.block)}>
        <Quote /> v{idx(a.version)} · {a.quote}
      </button>
    )
  }
  function message(m: Message) {
    const human = m.role === 'Expert'
    return (
      <div className={human ? 'message human' : 'message agent'} key={m.id}>
        <div className="byline">
          {human ? <span className="face">Y</span> : logo}
          <strong>
            {human
              ? t('You')
              : m.sample
                ? 'Forma'
                : m.agent
                  ? 'Codex · ' + m.model
                  : (m.model ?? t('Pasted reply'))}
          </strong>
          <small>{m.sample ? t('Example') : ts(m.at)}</small>
          <button className="version" onClick={() => locate(m.version)}>
            v{idx(m.version)}
          </button>
        </div>
        {quoted(m)}
        {example
          .body(m)
          .split('\n\n')
          .map((p, i) => (
            <p className={p.includes('⟹') ? 'formula' : ''} key={i}>
              {p}
            </p>
          ))}
        {cloud && (m.engine === 'codex' || m.agent) && (
          <AgentStatus
            key={m.runId ?? m.id}
            message={m}
            job={activity[m.runId ?? m.id]}
            token={cloud.token}
            zh={zh}
            review={() => open({ type: 'proposal', id: m.id })}
          />
        )}
        {pending(m)}
        <div className="actions">
          {!human && (
            <>
              <button onClick={() => open({ type: 'verify', mode: 'Astra', message: m })}>
                <Sigma /> {t('Paper proof')}
              </button>
              <button onClick={() => open({ type: 'verify', mode: 'Lean', message: m })}>
                <Braces /> Lean
              </button>
            </>
          )}
          <button onClick={() => open({ type: 'fork', message: m.id, version: m.version })}>
            <GitFork /> {t('Branch')}
          </button>
          <Icon
            label={t('Copy message')}
            on={async () => {
              try {
                await navigator.clipboard.writeText(example.body(m))
                notify(t('Message copied'))
              } catch {
                notify(t('Copy unavailable. Select text to copy.'))
              }
            }}
          >
            <Copy />
          </Icon>
        </div>
      </div>
    )
  }
  function modal(d: Dialog) {
    const close = () => open(null)
    const wrap = (title: string, node: React.ReactNode) => (
      <Modal title={title} close={close}>
        {node}
      </Modal>
    )
    if (d.type === 'proposal') {
      const m = b.messages.find((x) => x.id === d.id)!
      const base = b.versions.find((x) => x.id === m.version)!
      const stale = latest(b).id !== base.id
      return wrap(
        zh ? '审阅规格修改' : 'Review proposed changes',
        <Changes
          base={base}
          next={m.proposal!}
          stale={stale}
          zh={zh}
          decide={(accept) => {
            if (m.decision || (accept && stale)) return
            const branch = accept
              ? appendSpec(b, {
                  ...m.proposal!,
                  change: zh ? '采纳 Codex 提案' : 'Accepted Codex proposal',
                })
              : b
            patch({
              ...branch,
              messages: b.messages.map((x) =>
                x === m ? { ...x, decision: accept ? 'accepted' : 'rejected', decidedAt: now() } : x,
              ),
            })
            if (accept) {
              setVersion('')
              setRight(true)
              setMobile('doc')
              setFormat(false)
            }
            close()
          }}
        />,
      )
    }
    if (d.type === 'cloud' || (cloud && d.type === 'about'))
      return wrap(
        zh ? '云端工作区' : 'Cloud workspace',
        <CloudPanel cloud={cloud} change={switchCloud} saving={saving} />,
      )
    if (d.type === 'new')
      return wrap(
        t('New research project'),
        <NewProject
          online={!!cloud}
          create={(item) => {
            setRight(true)
            if (cloud)
              item.messages[0] = {
                ...item.messages[0],
                pending: true,
                opening: prefs.settings.lang,
                engine: mode,
                web: false,
              }
            choose(item.id, item)
          }}
        />,
      )
    if (d.type === 'fork' || d.type === 'rename') {
      const title =
        d.type === 'rename' ? t('Rename branch') : t('Branch from v') + idx(d.version ?? spec.id)
      return wrap(
        title,
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const name = String(new FormData(e.currentTarget).get('name')).trim()
            if (!name) return
            if (d.type === 'rename') {
              patch({ name, customName: true })
              close()
              return
            }
            const item = fork(b, name, d.version ?? spec.id, d.message)
            item.customName = true
            choose(item.id, item)
          }}
        >
          {d.type === 'fork' && (
            <p>
              {t(
                'Copy the discussion and specification up to this point. Pending requests and unsent drafts stay on the original branch.',
              )}
            </p>
          )}
          <label>
            {t('Name')}
            <input
              name="name"
              required
              maxLength={100}
              autoFocus
              defaultValue={d.type === 'rename' ? b.name : ''}
              placeholder={t('e.g. Recursive subtyping')}
            />
          </label>
          <div className="end">
            <button className="primary">{d.type === 'rename' ? t('Rename') : t('Create')}</button>
          </div>
        </form>,
      )
    }
    if (d.type === 'edit')
      return wrap(
        t('Edit specification'),
        <SpecEditor
          base={d.spec}
          save={(s) => {
            patch(appendSpec(b, s))
            setVersion('')
            close()
          }}
        />,
      )
    if (d.type === 'paste')
      return wrap(
        t('Paste a model response'),
        <form
          onSubmit={(e) => {
            e.preventDefault()
            send('theory', String(new FormData(e.currentTarget).get('body')))
          }}
        >
          <p>
            {t('Record a response from another tool alongside your notes. It will be marked as pasted.')}
          </p>
          <textarea autoFocus name="body" rows={9} required placeholder={t('Paste the reply here…')} />
          <div className="end">
            <button className="primary">{t('Add reply')}</button>
          </div>
        </form>,
      )
    if (d.type === 'verify')
      return wrap(
        (d.mode === 'Lean' ? t('Lean verification') : t('Astra paper proof')) +
          ' · v' +
          idx(d.message.version),
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const claim = String(new FormData(e.currentTarget).get('claim')).trim()
            if (!claim) return
            const c: Check = {
              id: uid(),
              mode: d.mode,
              pending: cloud ? true : undefined,
              version: d.message.version,
              message: d.message.id,
              claim,
              at: now(),
            }
            patch({ checks: [c, ...b.checks] })
            open({ type: 'jobs' })
          }}
        >
          <p>
            {cloud
              ? zh
                ? '使用这条回复和对应文档版本进行独立验证。'
                : 'Check this reply against its pinned specification.'
              : t(
                  'Prepare a request with this message and its exact specification. Workers are offline in this preview. No proof will run.',
                )}
          </p>
          <label>
            {t('Claim or question')}
            <textarea name="claim" rows={6} required defaultValue={example.body(d.message)} />
          </label>
          <div className="end">
            <button className="primary">
              {cloud ? (zh ? '开始验证' : 'Run verification') : t('Save request')}
            </button>
          </div>
        </form>,
      )
    if (d.type === 'versions')
      return wrap(
        t('Specification history'),
        <>
          {b.versions
            .slice()
            .reverse()
            .map((v) => (
              <button className="navItem" key={v.id} onClick={() => locate(v.id)}>
                <History />v{idx(v.id)} · {example.spec(v).change}
              </button>
            ))}
        </>,
      )
    if (d.type === 'jobs')
      return wrap(
        t('Verification requests'),
        <>
          <p>
            {cloud
              ? zh
                ? '纸面推导供审阅。Lean 只检查生成的定理，请核对它是否准确表达原命题。'
                : 'Review paper arguments independently. Lean checks the generated theorem. Check that it matches the intended claim.'
              : t(
                  'Saved on this device. Export a request to review it elsewhere. No verification service is connected.',
                )}
          </p>
          {!b.checks.length && (
            <p>{t('Choose Paper proof or Lean below a research reply to prepare a request.')}</p>
          )}
          {b.checks.map((c) => (
            <section key={c.id}>
              <strong>
                {c.mode} · v{idx(c.version)} ·{' '}
                {cloud
                  ? c.pending
                    ? zh
                      ? '进行中'
                      : 'Working…'
                    : (c.failure ??
                      (c.audit
                        ? c.audit.ok
                          ? zh
                            ? 'Lean 检查通过'
                            : 'Lean passed'
                          : zh
                            ? '未通过'
                            : 'Unverified'
                        : zh
                          ? '纸面推导'
                          : 'Paper argument'))
                  : c.version === latest(b).id
                    ? t('Not run')
                    : t('Earlier version · not run')}
              </strong>
              <p>{c.claim}</p>
              {c.model && <small>{c.model}</small>}
              {c.output && <pre className="runText">{c.output}</pre>}
              {c.audit && <pre className="runText">{c.audit.detail}</pre>}
              <button onClick={() => download('request-' + c.id, reviewPacket(b, c))}>
                <Download /> {t('Export JSON')}
              </button>
            </section>
          ))}
        </>,
      )
    if (d.type === 'comments')
      return wrap(
        t('Anchored comments'),
        <>
          {!comments.length && (
            <p>{t('Select text inside a section or rule and choose Theory or Formatting.')}</p>
          )}
          {comments.map((m) => (
            <section key={m.id}>
              <small>{m.channel === 'theory' ? t('Theory') : t('Formatting')}</small>
              {quoted(m)}
              <p>{m.body}</p>
            </section>
          ))}
        </>,
      )
    if (d.type === 'compare' && previous) {
      const changed = (a: Spec, z: Spec, tag: 'ins' | 'del') => [
        ...(a.title !== z.title ? [<div key="title">{React.createElement(tag, {}, a.title)}</div>] : []),
        ...a.blocks
          .filter((x) => !z.blocks.some((y) => x.id === y.id && x.name === y.name && x.text === y.text))
          .map((x) => <div key={x.id}>{React.createElement(tag, {}, x.name + '\n' + x.text)}</div>),
      ]
      return wrap(
        t('Compare v') + (idx(spec.id) - 1) + ' → v' + idx(spec.id),
        <>
          <p>{spec.change}</p>
          {changed(previous, spec, 'del')}
          {changed(spec, previous, 'ins')}
          <button onClick={() => locate(previous.id)}>
            <History /> {t('Open earlier version')}
          </button>
        </>,
      )
    }
    return wrap(
      t('Forma · PL Theory Studio'),
      <>
        <p>
          {t(
            'This frontend preview works locally in this browser. The initial discussion is illustrative. New notes, pasted replies, comments and specification changes stay in browser storage. No model or Lean service is connected.',
          )}
        </p>
        <p>
          {t(
            'Select text in the paper to attach a comment. Fork from a reply to try another design, or save a fresh version with Edit. Use Export to keep a copy of this branch without unsent drafts.',
          )}
        </p>
        <p>
          {t(
            'Anyone sharing this browser profile can read the workspace. Avoid confidential material on shared devices. Clearing site data removes local work.',
          )}
        </p>
      </>,
    )
  }
  const tree = (parent?: string, depth = 0): React.ReactNode =>
    lab.branches
      .filter((x) => x.parent === parent)
      .map((x) => (
        <React.Fragment key={x.id}>
          <button
            className={'navItem ' + (x === b ? 'selected' : '')}
            style={{ paddingLeft: 10 + Math.min(depth, 5) * 13 }}
            onClick={() => choose(x.id)}
          >
            {parent ? <GitBranch /> : <BookOpen />}
            <span>{example.name(x)}</span>
            {x === b && <i />}
          </button>
          {tree(x.id, depth + 1)}
        </React.Fragment>
      ))
  const formatNotes = b.messages.filter((m) => m.channel === 'format')
  return (
    <div className={'shell mobile-' + mobile + (left ? '' : ' hideLeft') + (right ? '' : ' hideRight')}>
      <header className="top">
        <div className="brand">{logo} Forma</div>
        <div className="crumb">
          <Icon label={t('Toggle sidebar')} on={() => setLeft(!left)}>
            <PanelLeft />
          </Icon>
          <span>{t('Workspace')}</span>
          <ChevronRight />
          <strong>{example.name(b)}</strong>
        </div>
        <button className="preview" onClick={() => open({ type: 'cloud' })}>
          {cloud ? (zh ? '云端' : 'Cloud') : zh ? '登录' : 'Sign in'}
        </button>
        <div className="spacer" />
        <div className="saved">
          {!error && <Tick />}
          {error
            ? t('Not saved')
            : cloud
              ? saving
                ? zh
                  ? '正在保存…'
                  : 'Saving…'
                : zh
                  ? '已同步'
                  : 'Synced'
              : t('Saved locally')}
        </div>
        <Preferences {...prefs} />
        <button
          className="export"
          aria-label={t('Export')}
          onClick={() => download('forma-' + b.id, exportBranch(b))}
        >
          <Download /> <span>{t('Export')}</span>
        </button>
        <Icon label={t('Toggle specification')} on={() => setRight(!right)}>
          <PanelRight />
        </Icon>
      </header>
      <nav className="smallNav">
        {(['tree', 'chat', 'doc'] as const).map((name, i) => (
          <button key={name} className={mobile === name ? 'active' : ''} onClick={() => setMobile(name)}>
            {[t('Branches'), t('Discussion'), t('Spec & notes')][i]}
          </button>
        ))}
      </nav>
      <main>
        <aside>
          <button className="new" onClick={() => open({ type: 'new' })}>
            <Plus /> {t('New project')}
          </button>
          <div className="caption">{t('Research tree')}</div>
          {tree()}
          <button className="navItem dim" onClick={() => open({ type: 'fork' })}>
            <GitFork />
            {t('New branch')}
          </button>
          <div className="caption">{t('Specification history')}</div>
          {b.versions
            .slice()
            .reverse()
            .map((v) => (
              <button
                className={'navItem history ' + (spec.id === v.id ? 'here' : '')}
                key={v.id}
                onClick={() => locate(v.id)}
              >
                <small>v{idx(v.id)}</small>
                <span>{example.spec(v).change}</span>
              </button>
            ))}
          <div className="spacer" />
          <button className="navItem" onClick={() => open({ type: 'jobs' })}>
            <ListChecks />
            {t('Verification')} <small>{b.checks.length}</small>
          </button>
          <button className="navItem dim" onClick={() => open({ type: 'about' })}>
            <CircleHelp />
            {cloud ? (zh ? '云端工作区' : 'Cloud workspace') : t('About this preview')}
          </button>
        </aside>
        <div className="panes" style={{ '--split': width + '%' } as React.CSSProperties}>
          <section className="chat">
            <header className="paneHeader">
              <MessageCircle />
              <strong>{t('Theory discussion')}</strong>
              <div className="spacer" />
              <Icon label={t('Rename branch')} on={() => open({ type: 'rename' })}>
                <Pencil />
              </Icon>
              <Icon label={t('Branch from here')} on={() => open({ type: 'fork' })}>
                <GitFork />
              </Icon>
            </header>
            <div className="scroll chatScroll" ref={chat}>
              {b.sample && <div className="example">{t('Illustrative discussion')}</div>}
              {b.messages.filter((m) => m.channel === 'theory').map(message)}
              {!b.messages.some((m) => m.channel === 'theory') && (
                <div className="blank">
                  <MessageCircle />
                  <h2>{b.name}</h2>
                  <p>
                    {cloud
                      ? zh
                        ? '在这里讨论类型设计，或新建项目并附上规格文档。'
                        : 'Ask a type design question or start a new project with a specification.'
                      : t(
                          'Start with a question or paste a model reply. This preview saves your notes locally and does not generate replies.',
                        )}
                  </p>
                </div>
              )}
            </div>
            <div className="inputArea">{composer('theory')}</div>
          </section>
          <div
            className="divider"
            role="separator"
            aria-label={t('Resize specification')}
            aria-orientation="vertical"
            aria-valuenow={width}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
                setWidth(Math.min(62, Math.max(32, width + (e.key === 'ArrowLeft' ? 2 : -2))))
            }}
            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
            onPointerMove={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
              const box = e.currentTarget.parentElement!.getBoundingClientRect()
              setWidth(Math.min(62, Math.max(32, (100 * (box.right - e.clientX)) / box.width)))
            }}
          />
          <section className="doc">
            <header className="paneHeader">
              <FileText />
              <strong>{t('Specification')}</strong>
              <button
                className="version"
                title={t('Version history')}
                onClick={() => open({ type: 'versions' })}
              >
                v{idx(spec.id)} <ChevronDown />
              </button>
              <div className="spacer" />
              <button
                title={t('Anchored comments')}
                aria-label={t('Anchored comments')}
                onClick={() => open({ type: 'comments' })}
              >
                <MessageSquarePlus />
                {comments.length || ''}
              </button>
              {previous && (
                <Icon label={t('Compare versions')} on={() => open({ type: 'compare' })}>
                  <GitCompare />
                </Icon>
              )}
              <button onClick={() => open({ type: 'edit', spec })}>
                <Pencil />
                {t('Edit')}
              </button>
            </header>
            <div className="tabs">
              <button className={!format ? 'active' : ''} onClick={() => setFormat(false)}>
                <BookOpen />
                {t('Document')}
              </button>
              <button className={format ? 'active' : ''} onClick={() => setFormat(true)}>
                <Type />
                {t('Formatting')} {formatNotes.length || ''}
              </button>
            </div>
            {!current && (
              <div className="notice">
                {t('Viewing v')}
                {idx(spec.id)}
                <button
                  onClick={() => {
                    patch(
                      appendSpec(b, {
                        ...b.versions[idx(spec.id) - 1],
                        change: t('Restore v') + idx(spec.id),
                      }),
                    )
                    setVersion('')
                  }}
                >
                  <RotateCcw /> {t('Restore as new')}
                </button>
                <button onClick={() => locate(latest(b).id)}>{t('Latest')}</button>
              </div>
            )}
            {selection && (
              <div className="selection">
                <Quote />
                <span>{selection.quote}</span>
                <button onClick={() => anchor('theory')}>{t('Theory')}</button>
                <button onClick={() => anchor('format')}>{t('Formatting')}</button>
                <Icon label={t('Dismiss selection')} on={() => select(undefined)}>
                  <X />
                </Icon>
              </div>
            )}
            <div className="scroll paperScroll" ref={paper}>
              <article
                className="paper"
                style={{ fontSize: b.style.scale / 100 + 'rem', lineHeight: b.style.spacing }}
                onMouseUp={watchSelection}
                onKeyUp={watchSelection}
                onTouchEnd={() => setTimeout(watchSelection, 180)}
              >
                <div className="kicker">
                  {t('Working draft')} <span> / </span> v{idx(spec.id)}
                </div>
                <h1>{spec.title}</h1>
                {spec.blocks.map((x, i) => (
                  <div
                    className={focus === x.id ? 'focused' : ''}
                    key={x.id}
                    onClick={() => setFocus('')}
                  >
                    <DocBlock
                      show={b.style.labels}
                      block={x}
                      number={spec.blocks.slice(0, i + 1).filter((a) => a.kind === 'text').length}
                    />
                  </div>
                ))}
              </article>
              {!format && (
                <div className="hint">
                  <Quote /> {t('Select text in the document to comment')}
                </div>
              )}
            </div>
            {format && (
              <div className="format">
                <div className="tools">
                  <SlidersHorizontal />
                  <Icon
                    label={t('Decrease font size')}
                    on={() => patch({ style: { ...b.style, scale: Math.max(75, b.style.scale - 5) } })}
                  >
                    <Minus />
                  </Icon>
                  {b.style.scale}%
                  <Icon
                    label={t('Increase font size')}
                    on={() => patch({ style: { ...b.style, scale: Math.min(150, b.style.scale + 5) } })}
                  >
                    <Plus />
                  </Icon>
                  <button
                    onClick={() =>
                      patch({ style: { ...b.style, spacing: b.style.spacing === 1.65 ? 1.35 : 1.65 } })
                    }
                  >
                    {b.style.spacing === 1.65 ? t('Compact') : t('Relax spacing')}
                  </button>
                  <button onClick={() => patch({ style: { ...b.style, labels: !b.style.labels } })}>
                    {t(b.style.labels ? 'Hide rule names' : 'Show rule names')}
                  </button>
                </div>
                {formatNotes.map((m) => (
                  <div className="formatMsg" key={m.id}>
                    {cloud && <strong>{m.model ?? t('You')} · </strong>}
                    {quoted(m)}
                    {m.body}
                    {pending(m)}
                  </div>
                ))}
                {composer('format')}
              </div>
            )}
          </section>
        </div>
      </main>
      {dialog && modal(dialog)}
      {(error || tip) && (
        <div role="status" className="toast">
          {error || tip}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Root />)
