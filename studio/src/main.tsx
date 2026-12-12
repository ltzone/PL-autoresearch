import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Send,
  BookOpen,
  Braces,
  Check as Tick,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Copy,
  Download,
  FileText,
  FlaskConical,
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
import {
  appendSpec,
  empty,
  exportBranch,
  fork,
  key,
  latest,
  now,
  reviewPacket,
  seed,
  uid,
} from './model.ts'
import '@fontsource/source-serif-4/latin-400.css'
import '@fontsource/source-serif-4/latin-600.css'
import './style.css'

type Channel = 'theory' | 'format'
type Dialog =
  | { type: 'new' | 'fork' | 'rename'; version?: string; message?: string }
  | { type: 'edit'; spec: Spec }
  | { type: 'verify'; message: Message; mode: Check['mode'] }
  | { type: 'about' | 'versions' | 'jobs' | 'compare' | 'comments' | 'paste' }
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
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog ref={ref} onCancel={close}>
      <header>
        <strong>{title}</strong>
        <Icon label="Close" on={close}>
          <X />
        </Icon>
      </header>
      {children}
    </dialog>
  )
}

function DocBlock({ block, number, show }: { block: Block; number: number; show: boolean }) {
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
          <p>{block.text || 'Use Edit to write this section.'}</p>
        </>
      )}
    </div>
  )
}

function SpecEditor({ base, save }: { base: Spec; save: (spec: Spec) => void }) {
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
        if (valid) save({ ...doc, change: doc.change.trim() || 'Edited specification' })
      }}
    >
      <label>
        Title
        <input required value={doc.title} onChange={(e) => setDoc({ ...doc, title: e.target.value })} />
      </label>
      {doc.blocks.map((b, i) => (
        <section className="editBlock" key={b.id}>
          <div className="line">
            <span>{b.kind === 'rule' ? 'Rule · premise on line 1, conclusion below' : 'Section'}</span>
            <button
              type="button"
              onClick={() => setDoc({ ...doc, blocks: doc.blocks.filter((x) => x.id !== b.id) })}
            >
              Remove
            </button>
          </div>
          <input
            aria-label="Block title"
            placeholder="Name"
            value={b.name}
            onChange={(e) => edit(i, { name: e.target.value })}
          />
          <textarea
            rows={3}
            placeholder="Unicode text"
            value={b.text}
            onChange={(e) => edit(i, { text: e.target.value })}
          />
        </section>
      ))}
      <div className="tools">
        <button type="button" onClick={() => add('text')}>
          <Plus /> Section
        </button>
        <button type="button" onClick={() => add('rule')}>
          <Plus /> Rule
        </button>
      </div>
      <label>
        Version note
        <input
          placeholder="Summarize this change"
          value={doc.change}
          onChange={(e) => setDoc({ ...doc, change: e.target.value })}
        />
      </label>
      <div className="end">
        <button className="primary" disabled={!valid}>
          Save new version
        </button>
      </div>
    </form>
  )
}

function App() {
  const [lab, setLab] = useState(initial)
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
  const spec = b.versions.find((x) => x.id === version) ?? latest(b)
  const idx = (v: string) => b.versions.findIndex((s) => s.id === v) + 1
  const current = spec.id === latest(b).id
  const previous = b.versions[idx(spec.id) - 2]
  const comments = b.messages.filter((m) => m.target)
  const branchLabel = (id: string) => lab.branches.find((x) => x.id === id)?.name
  const update = (next: Lab) => {
    try {
      const saved = localStorage.getItem(key)
      if (saved && JSON.parse(saved).revision !== lab.revision) {
        fail('Changed in another tab. Export this branch if needed, then reload.')
        return
      }
      const data = { ...next, revision: uid() }
      localStorage.setItem(key, JSON.stringify(data))
      fail('')
      setLab(data)
    } catch {
      setLab(next)
      fail('Storage unavailable. Export to keep your work.')
    }
  }
  const patch = (delta: Partial<Branch>) =>
    update({ ...lab, branches: lab.branches.map((x) => (x.id === b.id ? { ...x, ...delta } : x)) })
  const choose = (id: string, add?: Branch) => {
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
      const t = setTimeout(() => notify(''), 3000)
      return () => clearTimeout(t)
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
  function send(channel: Channel, pasted?: string) {
    const d = b.drafts[channel]
    const body = (pasted ?? d.text).trim()
    if (!body) return
    const target = pasted ? undefined : d.target
    const m: Message = {
      id: uid(),
      at: now(),
      body,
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
        {d.target && (
          <div className="line quote">
            <Quote />{' '}
            <span>
              v{idx(d.target.version)} · {d.target.quote}
            </span>
            <Icon label="Remove quote" on={() => draft(ch, { target: undefined })}>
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
            ch === 'theory' ? 'Add a question or design note…' : 'Add a layout or notation note…'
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
            <button onClick={() => open({ type: 'paste' })} title="Add an existing model response">
              <Plus /> Paste reply
            </button>
          ) : (
            <small>Formatting notes only</small>
          )}
          <span className="spacer" />
          <small>Local only</small>
          <button
            className="primary arrow"
            aria-label={'Save ' + ch + ' note'}
            disabled={!d.text.trim()}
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
          <strong>{human ? 'You' : m.sample ? 'Forma' : 'Pasted reply'}</strong>
          <small>{m.sample ? 'Example' : ts(m.at)}</small>
          <button className="version" onClick={() => locate(m.version)}>
            v{idx(m.version)}
          </button>
        </div>
        {quoted(m)}
        {m.body.split('\n\n').map((p, i) => (
          <p className={p.includes('⟹') ? 'formula' : ''} key={i}>
            {p}
          </p>
        ))}
        <div className="actions">
          {!human && (
            <>
              <button onClick={() => open({ type: 'verify', mode: 'Astra', message: m })}>
                <Sigma /> Paper proof
              </button>
              <button onClick={() => open({ type: 'verify', mode: 'Lean', message: m })}>
                <Braces /> Lean
              </button>
            </>
          )}
          <button onClick={() => open({ type: 'fork', message: m.id, version: m.version })}>
            <GitFork /> Branch
          </button>
          <Icon
            label="Copy message"
            on={async () => {
              try {
                await navigator.clipboard.writeText(m.body)
                notify('Message copied')
              } catch {
                notify('Copy unavailable. Select text to copy.')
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
    if (d.type === 'new' || d.type === 'fork' || d.type === 'rename') {
      const title =
        d.type === 'new'
          ? 'New research project'
          : d.type === 'rename'
            ? 'Rename branch'
            : 'Branch from v' + idx(d.version ?? spec.id)
      return wrap(
        title,
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const name = String(new FormData(e.currentTarget).get('name')).trim()
            if (!name) return
            if (d.type === 'rename') {
              patch({ name })
              close()
              return
            }
            const item = d.type === 'new' ? empty(name) : fork(b, name, d.version ?? spec.id, d.message)
            choose(item.id, item)
          }}
        >
          {d.type === 'fork' && (
            <p>
              Copy the discussion and specification up to this point. Pending requests and unsent drafts
              stay on the original branch.
            </p>
          )}
          <label>
            Name
            <input
              name="name"
              required
              maxLength={100}
              autoFocus
              defaultValue={d.type === 'rename' ? b.name : ''}
              placeholder="e.g. Recursive subtyping"
            />
          </label>
          <div className="end">
            <button className="primary">{d.type === 'rename' ? 'Rename' : 'Create'}</button>
          </div>
        </form>,
      )
    }
    if (d.type === 'edit')
      return wrap(
        'Edit specification',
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
        'Paste a model response',
        <form
          onSubmit={(e) => {
            e.preventDefault()
            send('theory', String(new FormData(e.currentTarget).get('body')))
          }}
        >
          <p>Record a response from another tool alongside your notes. It will be marked as pasted.</p>
          <textarea autoFocus name="body" rows={9} required placeholder="Paste the reply here…" />
          <div className="end">
            <button className="primary">Add reply</button>
          </div>
        </form>,
      )
    if (d.type === 'verify')
      return wrap(
        (d.mode === 'Lean' ? 'Lean verification' : 'Astra paper proof') +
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
            Prepare a request with this message and its exact specification. Workers are offline in this
            preview. No proof will run.
          </p>
          <label>
            Claim or question
            <textarea name="claim" rows={6} required defaultValue={d.message.body} />
          </label>
          <div className="end">
            <button className="primary">Save request</button>
          </div>
        </form>,
      )
    if (d.type === 'versions')
      return wrap(
        'Specification history',
        <>
          {b.versions
            .slice()
            .reverse()
            .map((v) => (
              <button className="navItem" key={v.id} onClick={() => locate(v.id)}>
                <History />v{idx(v.id)} · {v.change}
              </button>
            ))}
        </>,
      )
    if (d.type === 'jobs')
      return wrap(
        'Verification requests',
        <>
          <p>
            Saved on this device. Export a request to review it elsewhere. No verification service is
            connected.
          </p>
          {!b.checks.length && (
            <p>Choose Paper proof or Lean below a research reply to prepare a request.</p>
          )}
          {b.checks.map((c) => (
            <section key={c.id}>
              <strong>
                {c.mode} · v{idx(c.version)} ·{' '}
                {c.version === latest(b).id ? 'Not run' : 'Earlier version · not run'}
              </strong>
              <p>{c.claim}</p>
              <button onClick={() => download('request-' + c.id, reviewPacket(b, c))}>
                <Download /> Export JSON
              </button>
            </section>
          ))}
        </>,
      )
    if (d.type === 'comments')
      return wrap(
        'Anchored comments',
        <>
          {!comments.length && (
            <p>Select text inside a section or rule and choose Theory or Formatting.</p>
          )}
          {comments.map((m) => (
            <section key={m.id}>
              <small>{m.channel === 'theory' ? 'Theory' : 'Formatting'}</small>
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
        'Compare v' + (idx(spec.id) - 1) + ' → v' + idx(spec.id),
        <>
          <p>{spec.change}</p>
          {changed(previous, spec, 'del')}
          {changed(spec, previous, 'ins')}
          <button onClick={() => locate(previous.id)}>
            <History /> Open earlier version
          </button>
        </>,
      )
    }
    return wrap(
      'Forma · PL Theory Studio',
      <>
        <p>
          This frontend preview works locally in this browser. The initial discussion is illustrative.
          New notes, pasted replies, comments and specification changes stay in browser storage. No model
          or Lean service is connected.
        </p>
        <p>
          Select text in the paper to attach a comment. Fork from a reply to try another design, or save
          a fresh version with Edit. Use Export to keep a copy of this branch without unsent drafts.
        </p>
        <p>
          Anyone sharing this browser profile can read the workspace. Avoid confidential material on
          shared devices. Clearing site data removes local work.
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
            <span>{x.name}</span>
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
          <Icon label="Toggle sidebar" on={() => setLeft(!left)}>
            <PanelLeft />
          </Icon>
          <span>Workspace</span>
          <ChevronRight />
          <strong>{b.name}</strong>
          <button className="preview" onClick={() => open({ type: 'about' })}>
            Preview
          </button>
        </div>
        <div className="spacer" />
        <div className="saved">
          {!error && <Tick />}
          {error ? 'Not saved' : 'Saved locally'}
        </div>
        <button className="export" onClick={() => download('forma-' + b.id, exportBranch(b))}>
          <Download /> Export
        </button>
        <Icon label="Toggle specification" on={() => setRight(!right)}>
          <PanelRight />
        </Icon>
      </header>
      <nav className="smallNav">
        {(['tree', 'chat', 'doc'] as const).map((name, i) => (
          <button key={name} className={mobile === name ? 'active' : ''} onClick={() => setMobile(name)}>
            {['Branches', 'Discussion', 'Spec & notes'][i]}
          </button>
        ))}
      </nav>
      <main>
        <aside>
          <button className="new" onClick={() => open({ type: 'new' })}>
            <Plus /> New project
          </button>
          <div className="caption">Research tree</div>
          {tree()}
          <button className="navItem dim" onClick={() => open({ type: 'fork' })}>
            <GitFork />
            New branch
          </button>
          <div className="caption">Specification history</div>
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
                <span>{v.change}</span>
              </button>
            ))}
          <div className="spacer" />
          <button className="navItem" onClick={() => open({ type: 'jobs' })}>
            <ListChecks />
            Verification <small>{b.checks.length}</small>
          </button>
          <button className="navItem dim" onClick={() => open({ type: 'about' })}>
            <CircleHelp />
            About this preview
          </button>
        </aside>
        <div className="panes" style={{ '--split': width + '%' } as React.CSSProperties}>
          <section className="chat">
            <header className="paneHeader">
              <MessageCircle />
              <strong>Theory discussion</strong>
              <div className="spacer" />
              <Icon label="Rename branch" on={() => open({ type: 'rename' })}>
                <Pencil />
              </Icon>
              <Icon label="Branch from here" on={() => open({ type: 'fork' })}>
                <GitFork />
              </Icon>
            </header>
            <div className="scroll chatScroll" ref={chat}>
              {b.sample && <div className="example">Illustrative discussion</div>}
              {b.messages.filter((m) => m.channel === 'theory').map(message)}
              {!b.messages.some((m) => m.channel === 'theory') && (
                <div className="blank">
                  <MessageCircle />
                  <h2>{b.name}</h2>
                  <p>
                    Start with a question or paste a model reply. This preview saves your notes locally
                    and does not generate replies.
                  </p>
                </div>
              )}
            </div>
            <div className="inputArea">{composer('theory')}</div>
          </section>
          <div
            className="divider"
            role="separator"
            aria-label="Resize specification"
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
              <strong>Specification</strong>
              <button
                className="version"
                title="Version history"
                onClick={() => open({ type: 'versions' })}
              >
                v{idx(spec.id)} <ChevronDown />
              </button>
              <div className="spacer" />
              <button
                title="Anchored comments"
                aria-label="Anchored comments"
                onClick={() => open({ type: 'comments' })}
              >
                <MessageSquarePlus />
                {comments.length || ''}
              </button>
              {previous && (
                <Icon label="Compare versions" on={() => open({ type: 'compare' })}>
                  <GitCompare />
                </Icon>
              )}
              <button onClick={() => open({ type: 'edit', spec })}>
                <Pencil />
                Edit
              </button>
            </header>
            <div className="tabs">
              <button className={!format ? 'active' : ''} onClick={() => setFormat(false)}>
                <BookOpen />
                Document
              </button>
              <button className={format ? 'active' : ''} onClick={() => setFormat(true)}>
                <Type />
                Formatting {formatNotes.length || ''}
              </button>
            </div>
            {!current && (
              <div className="notice">
                Viewing v{idx(spec.id)}
                <button
                  onClick={() => {
                    patch(appendSpec(b, { ...spec, change: 'Restore v' + idx(spec.id) }))
                    setVersion('')
                  }}
                >
                  <RotateCcw /> Restore as new
                </button>
                <button onClick={() => locate(latest(b).id)}>Latest</button>
              </div>
            )}
            {selection && (
              <div className="selection">
                <Quote />
                <span>{selection.quote}</span>
                <button onClick={() => anchor('theory')}>Theory</button>
                <button onClick={() => anchor('format')}>Formatting</button>
                <Icon label="Dismiss selection" on={() => select(undefined)}>
                  <X />
                </Icon>
              </div>
            )}
            <div className="scroll paperScroll" ref={paper}>
              <article
                className="paper"
                style={{ fontSize: b.style.scale * 0.16, lineHeight: b.style.spacing }}
                onMouseUp={watchSelection}
                onKeyUp={watchSelection}
                onTouchEnd={() => setTimeout(watchSelection, 180)}
              >
                <div className="kicker">
                  Working draft <span> / </span> v{idx(spec.id)}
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
                  <Quote /> Select text in the document to comment
                </div>
              )}
            </div>
            {format && (
              <div className="format">
                <div className="tools">
                  <SlidersHorizontal />
                  <Icon
                    label="Decrease font size"
                    on={() => patch({ style: { ...b.style, scale: Math.max(75, b.style.scale - 5) } })}
                  >
                    <Minus />
                  </Icon>
                  {b.style.scale}%
                  <Icon
                    label="Increase font size"
                    on={() => patch({ style: { ...b.style, scale: Math.min(150, b.style.scale + 5) } })}
                  >
                    <Plus />
                  </Icon>
                  <button
                    onClick={() =>
                      patch({ style: { ...b.style, spacing: b.style.spacing === 1.65 ? 1.35 : 1.65 } })
                    }
                  >
                    {b.style.spacing === 1.65 ? 'Compact' : 'Relax spacing'}
                  </button>
                  <button onClick={() => patch({ style: { ...b.style, labels: !b.style.labels } })}>
                    {b.style.labels ? 'Hide' : 'Show'} rule names
                  </button>
                </div>
                {formatNotes.map((m) => (
                  <div className="formatMsg" key={m.id}>
                    {quoted(m)}
                    {m.body}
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
createRoot(document.getElementById('root')!).render(<App />)
