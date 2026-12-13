import { Citations, Cited } from './Citations.jsx'
import Message from './Message'
import Preferences, { useUI } from './Preferences'
import React, { useEffect, useState, useRef, useCallback } from 'react'
import {
  Layers,
  BookOpen,
  Inbox,
  Grid3X3,
  GitBranch,
  Lightbulb,
  LayoutDashboard,
  CircleDashed,
  CircleCheck,
  Clock,
  Search,
  RefreshCw,
  ChevronRight,
  ArrowRight,
  ArrowLeft,
  LogOut,
  Menu,
  X,
  PanelRight,
  Archive,
  Send,
} from 'lucide-react'
import {
  enqueue,
  lastReport,
  turnPrefix,
  singleThread,
  t3Turn,
  t3WebLink,
  timed,
  deadline,
  decide,
  latest,
  reviewed,
  exploration,
  log,
  active,
} from '../shared/workspace.mjs'
import { QueueForm, TimedProgress } from './Timed.jsx'
import './board.css'

const pages = {
  Overview: LayoutDashboard,
  Inbox,
  Tasks: CircleDashed,
  Matrix: Grid3X3,
  Ideas: Lightbulb,
  Literature: BookOpen,
  Lineage: GitBranch,
}
const options = ['All', 'Tier-S', 'Tier-A', 'Tier-B']
const matches = (item, q) =>
  !q || JSON.stringify(item).toLowerCase().includes(q.trim().toLowerCase())
const short = (id) => id.slice(0, 10)
const date = (x, locale) =>
  x
    ? new Date(x).toLocaleString(locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : '—'
function Tag({ value }) {
  const { tr } = useUI()
  return <span className={'tag ' + value}>{tr(value)}</span>
}
function Block({ title, children }) {
  const { tr } = useUI()
  return children ? (
    <section className="block">
      <h3>{tr(title)}</h3>
      {children}
    </section>
  ) : null
}
function ReplyForm({ busy, followup, act, box }) {
  const { tr } = useUI()
  const [text, setText] = useState('')
  const label = tr(followup ? 'Ask a follow-up' : 'Your guidance')
  return (
    <form
      className="action queue"
      onSubmit={(e) => {
        e.preventDefault()
        if (text.trim()) act(followup ? 'followup' : 'guide', text)
      }}
    >
      <strong>{tr('Continue in this T3 thread')}</strong>
      <textarea
        ref={box}
        name="note"
        required
        maxLength={3000}
        aria-label={label}
        placeholder={label}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <small>
        {tr('The agent replies once and waits for your next message.')}
      </small>
      <button disabled={busy || !text.trim()} className="primary">
        <Send /> {tr(followup ? 'Send follow-up' : 'Reply and resume')}
      </button>
    </form>
  )
}
function Tree({ b, select, query }) {
  const { tr } = useUI()
  const [drafts, setDrafts] = useState(true)
  const parents = new Map()
  for (const e of b.lineage)
    if (
      e.relation === 'primary' &&
      (drafts || e.status === 'confirmed') &&
      (!parents.has(e.paper_id) || e.status === 'confirmed')
    )
      parents.set(e.paper_id, e)
  const seen = new Set(),
    rows = []
  const add = (p, depth = 0) => {
    if (seen.has(p.id)) return
    seen.add(p.id)
    const edge = parents.get(p.id)
    if (matches(p, query))
      rows.push(
        <button
          key={p.id}
          className="line"
          style={{ paddingLeft: 14 + (query ? 0 : Math.min(6, depth) * 19) }}
          onClick={() => select(p)}
        >
          {depth ? <GitBranch /> : <BookOpen />}
          <small>{p.year}</small>
          <span>{p.title}</span>
          {edge && <Tag value={edge.status} />}
        </button>,
      )
    b.papers
      .filter((c) => parents.get(c.id)?.parent_paper_id === p.id)
      .forEach((c) => add(c, depth + 1))
  }
  b.papers.filter((p) => !parents.has(p.id)).forEach((p) => add(p))
  b.papers.forEach((p) => add(p))
  return (
    <>
      <div className="toolbar">
        <label>
          <input
            type="checkbox"
            checked={drafts}
            onChange={(e) => setDrafts(e.target.checked)}
          />{' '}
          {tr('Include proposed links')}
        </label>
        <small>{tr('Open a paper for evidence and related work')}</small>
      </div>
      {rows.length ? rows : <Empty />}
    </>
  )
}
function Empty({ children }) {
  const { tr } = useUI()
  return (
    <div className="empty">
      {tr(children || 'No matches. Try another search.')}
    </div>
  )
}

export default function Board({ b, initial, client, repo, close }) {
  const { tr, locale } = useUI()
  const [snapshot, setSnapshot] = useState(initial),
    [basePage, setPage] = useState('Overview'),
    [menu, setMenu] = useState(false)
  const [focus, setFocus] = useState(null),
    [baseQuery, setQuery] = useState(''),
    [tier, setTier] = useState('All'),
    [matrixIndex, setMatrixIndex] = useState(0)
  const reading = focus?.reading
  const page = reading ? 'Literature' : basePage
  const query = reading ? '' : baseQuery
  const openReference = useCallback(
    (paper) => setFocus((current) => ({ ...current, reading: paper })),
    [],
  )
  const backToReference = () =>
    setFocus((current) =>
      current?.reading ? { ...current, reading: null } : null,
    )
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [synced, setSynced] = useState(Date.now())
  const replyBox = useRef(null)
  const lock = useRef(false),
    search = useRef()
  const a = snapshot.value,
    matrix = b.matrices[matrixIndex]
  const tasks = a.tasks.slice().reverse(),
    running = tasks.filter((t) => active(t)),
    done = tasks.filter((t) => t.status === 'completed')
  const inbox = tasks.filter(
    (t) =>
      t.status === 'waiting' ||
      (t.status === 'completed' && !reviewed(a, t)) ||
      ['failed', 'interrupted'].includes(t.status),
  )
  const parked =
    focus?.type === 'task' ? a.tasks.find((t) => t.id === focus.data.id) : null
  const selected = parked || focus?.data
  const choose = (type, data, m = matrix) => {
    setFocus({ type, data, m })
    setError('')
  }
  const show = (p, q = '') => {
    setPage(p)
    setMenu(false)
    setQuery(q)
    setTier('All')
    setFocus(null)
    setError('')
    document.querySelector('.desk')?.scrollTo(0, 0)
  }
  async function sync(change, message, after) {
    if (lock.current || !client) return
    lock.current = true
    setBusy(true)
    try {
      const next = change
        ? await client.write(snapshot, change, message)
        : await client.activity()
      setSnapshot(next)
      setSynced(Date.now())
      setError('')
      after?.(next.value)
    } catch (e) {
      setError(e.message)
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape') {
        if (e.defaultPrevented || document.querySelector('.paper-preview'))
          return
        backToReference()
        setMenu(false)
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setFocus(null)
        setMenu(false)
        search.current?.focus()
      }
    }
    const timer = setInterval(() => {
      if (!document.hidden) sync()
    }, 20000)
    window.addEventListener('keydown', key)
    return () => {
      clearInterval(timer)
      window.removeEventListener('keydown', key)
    }
  }, [client])
  const ideaFor = (t) =>
    b.ideas.find((i) => i.id === exploration(a, t)?.idea_id)
  const papers = (ids) => b.papers.filter((p) => ids.includes(p.id))
  const ideasAt = (m, c) =>
    b.ideas.filter((i) =>
      i.placements.some((p) => p.matrix_id === m.id && p.cell_id === c.id),
    )
  const cellLabel = (m, c) =>
    m.rows.find((r) => r.id === c.row_id)?.label +
    ' × ' +
    m.columns.find((x) => x.id === c.column_id)?.label
  function ideaRow(i) {
    return (
      <button key={i.id} className="line" onClick={() => choose('idea', i)}>
        <Lightbulb />
        <small>{i.id}</small>
        <span>{i.title}</span>
        {i.priority && <Tag value={i.priority} />}
        <ChevronRight />
      </button>
    )
  }
  function paperRow(p) {
    return (
      <button key={p.id} className="line" onClick={() => choose('paper', p)}>
        <BookOpen />
        <small>{p.year}</small>
        <span>{p.title}</span>
        <ChevronRight />
      </button>
    )
  }
  const conversation = (t) =>
    client &&
    b.landscape.id !== 'smoke' &&
    t.input_revision === b.landscape.revision &&
    singleThread(a, t) &&
    (t.status === 'waiting' ||
      (t.status === 'completed' &&
        !running.some((other) => ideaFor(other)?.id === ideaFor(t)?.id)))
  function taskRow(t, inIdea) {
    return (
      <button key={t.id} className="line" onClick={() => choose('task', t)}>
        {t.status === 'completed' ? <CircleCheck /> : <Clock />}
        <span>
          {ideaFor(t)?.title || exploration(a, t)?.question || t.instruction}
        </span>
        <small>
          {timed(t)
            ? t.budget_minutes + ' ' + tr('min') + ' · ' + tr('Continuous')
            : date(latest(a, t)?.ended_at || latest(a, t)?.started_at, locale)}
        </small>
        {inIdea === true && conversation(t) ? (
          <span className="link">{tr('Continue conversation')} →</span>
        ) : (
          <Tag value={t.status} />
        )}
      </button>
    )
  }
  function section(title, view, items, render, empty) {
    return (
      <section className="strip">
        <button className="heading" onClick={() => show(view)}>
          {tr(title)}
          <small>{items.length}</small>
          <ArrowRight />
        </button>
        {items.length ? items.slice(0, 5).map(render) : <Empty>{empty}</Empty>}
      </section>
    )
  }
  function list(items, render) {
    return items.length ? items.map(render) : <Empty />
  }
  const nav = (p, n) => {
    const Icon = pages[p]
    return (
      <button
        key={p}
        className={page === p ? 'on' : ''}
        onClick={() => show(p)}
      >
        <Icon />
        {tr(p)}
        <small>{n}</small>
      </button>
    )
  }
  const cellLink = (m, c) => (
    <button
      key={m.id + '/' + c.id}
      className="link"
      onClick={() => choose('cell', c, m)}
    >
      <Grid3X3 />
      {cellLabel(m, c)}
    </button>
  )
  function detail(x, type) {
    if (type === 'cell') {
      const m = focus.m
      return (
        <>
          <h2>{cellLabel(m, x)}</h2>
          <p>
            <Cited text={x.summary} />
          </p>
          <Block title="Known obstacles">
            {x.obstacles?.map((o) => (
              <p key={o}>
                <Cited text={o} />
              </p>
            ))}
          </Block>
          <Block title="Research ideas">{list(ideasAt(m, x), ideaRow)}</Block>
          <Block title="Literature">
            {x.paper_ids.length
              ? papers(x.paper_ids).map(paperRow)
              : tr('No indexed paper in this cell. Novelty remains open.')}
          </Block>
        </>
      )
    }
    if (type === 'paper') {
      const edges = b.lineage.filter((e) =>
        [e.paper_id, e.parent_paper_id].includes(x.id),
      )
      return (
        <>
          <h2 id={'paper-' + x.id}>{x.title}</h2>
          <small>{[x.id, x.year].filter(Boolean).join(' · ')}</small>
          <p>{x.authors?.join(', ')}</p>
          <small>{x.citation}</small>
          {/^https?:\/\//.test(x.url) && (
            <p>
              <a href={x.url} target="_blank" rel="noreferrer">
                {tr('Open publication ↗')}
              </a>
            </p>
          )}
          <Block title="Key mechanisms">
            {x.summary && <Cited text={x.summary} />}
          </Block>
          <Block title="Matrix positions">
            {b.matrices.flatMap((m) =>
              m.cells
                .filter((c) => c.paper_ids.includes(x.id))
                .map((c) => cellLink(m, c)),
            )}
          </Block>
          <Block title="Literature links">
            {edges.map((e) => (
              <div className="edge" key={e.id}>
                <Tag value={e.status} />{' '}
                {e.relation === 'related'
                  ? tr('Related')
                  : e.paper_id === x.id
                    ? tr('Builds on')
                    : tr('Follow-up')}
                {paperRow(
                  papers([
                    e.paper_id === x.id ? e.parent_paper_id : e.paper_id,
                  ])[0],
                )}
                <p>
                  <Cited text={e.evidence} />
                </p>
              </div>
            ))}
          </Block>
          <Block title="Anchored ideas">
            {b.ideas.filter((i) => i.paper_ids.includes(x.id)).map(ideaRow)}
          </Block>
        </>
      )
    }
    if (type === 'idea') {
      const related = tasks.filter((t) => ideaFor(t)?.id === x.id)
      return (
        <>
          <h2>{x.title}</h2>
          <p>
            <Cited text={x.question} />
          </p>
          {related.map((t) => taskRow(t, true))}
          {client && !related.some(active) && (
            <QueueForm
              busy={busy}
              allowTimed={b.landscape.id !== 'smoke'}
              source={related.find((t) => lastReport(a, t))}
              submit={(text, options) => {
                let id
                sync(
                  (v) => {
                    id = enqueue(v, b, x.id, text, undefined, options).id
                  },
                  'Queue E1 · ' + x.id,
                  (v) =>
                    choose(
                      'task',
                      v.tasks.find((t) => t.id === id),
                    ),
                )
              }}
            />
          )}
          <Block title="Matrix positions">
            {x.placements.map((p) => {
              const m = b.matrices.find((m) => m.id === p.matrix_id)
              return (
                <div key={m.id + p.cell_id}>
                  {cellLink(
                    m,
                    m.cells.find((c) => c.id === p.cell_id),
                  )}
                  <Tag value={p.status} />
                </div>
              )
            })}
          </Block>
          <Block title="Motivating example">
            {x.example && <Cited text={x.example} />}
          </Block>
          <Block title="Core tension">
            {x.tension && <Cited text={x.tension} />}
          </Block>
          <Block title="First test">
            {x.litmus_test && <Cited text={x.litmus_test} />}
          </Block>
          <Block title="Anchor papers">
            {papers(x.paper_ids).map(paperRow)}
          </Block>
        </>
      )
    }
    const exp = exploration(a, x)
    const single = !timed(x) && latest(a, x)?.harness === 'T3 CLI'
    const canReply = conversation(x)
    const threadLink = single && t3WebLink(t3Turn(a, x))
    const events = log(a, x)
    const history = single
      ? events.filter((e) => e.kind !== 'progress')
      : timed(x)
        ? events.reverse()
        : events
    const speaker = (e) => {
      if (single && e.kind === 'response') return tr('You')
      if (single && ['checkpoint', 'result'].includes(e.kind))
        return tr('Agent')
      return tr(e.kind)
    }
    const act = (name, text) =>
      sync((v) => decide(v, x.id, name, text), name + ' · ' + short(x.id))
    return (
      <>
        <h2>{ideaFor(x)?.title || exp?.question}</h2>
        <p>
          <Tag value={x.status} /> {exp?.stage} · {tr(exp?.outcome)}
          {single && client && (
            <button
              title={tr('Refresh tasks')}
              aria-label={tr('Refresh tasks')}
              onClick={() => sync()}
              disabled={busy}
            >
              <RefreshCw />
            </button>
          )}
        </p>
        {timed(x) && (
          <TimedProgress
            a={a}
            task={x}
            busy={busy}
            onStop={client ? () => act('stop') : null}
          />
        )}
        <p>
          <Cited text={x.instruction} />
        </p>
        {canReply && (
          <button
            className="link"
            onClick={() => {
              const box = replyBox.current
              box.focus({ preventScroll: true })
              box.scrollIntoView({ block: 'center' })
            }}
          >
            {tr('Continue conversation')} <Send />
          </button>
        )}
        {threadLink && (
          <a
            className="link"
            href={threadLink}
            target="_blank"
            rel="noopener noreferrer"
          >
            {tr('Open in T3 ↗')}
          </a>
        )}
        {client && !active(x) && ideaFor(x) && (
          <button className="link" onClick={() => choose('idea', ideaFor(x))}>
            {tr('Open idea to start another run')} <ArrowRight />
          </button>
        )}
        {client && (
          <div className="action">
            {x.status === 'queued' && (
              <button disabled={busy} onClick={() => act('cancel')}>
                {tr('Cancel queued task')}
              </button>
            )}
            {!timed(x) &&
              ['failed', 'interrupted', 'cancelled'].includes(x.status) && (
                <button disabled={busy} onClick={() => act('retry')}>
                  {tr('Retry')}
                </button>
              )}
            {x.status === 'completed' && !reviewed(a, x) && (
              <button disabled={busy} onClick={() => act('archive')}>
                <Archive />
                {tr('Archive in Inbox')}
              </button>
            )}
            {!single &&
              x.status === 'waiting' &&
              Date.now() < deadline(a, x) && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    act('guide', new FormData(e.target).get('note'))
                  }}
                >
                  <textarea
                    required
                    name="note"
                    maxLength="3000"
                    placeholder={tr('Your guidance')}
                  />
                  <button disabled={busy} className="primary">
                    <Send />
                    {tr('Reply and resume')}
                  </button>
                </form>
              )}
          </div>
        )}
        <Block title="Research log">
          {history.map((e) => (
            <div
              className={
                single && e.kind === 'response' ? 'edge researcher' : 'edge'
              }
              key={e.id}
            >
              <small>
                {date(e.at, locale)} · {speaker(e)}
              </small>
              {e.kind === 'progress' ? (
                <p>
                  {e.text.startsWith(turnPrefix)
                    ? tr('Connected to T3')
                    : tr(e.text)}
                </p>
              ) : (
                <Message text={e.text} />
              )}
              {a.interventions
                .filter((i) => i.checkpoint_id === e.id)
                .map((i) => (
                  <div key={i.id} className={single ? 'researcher' : undefined}>
                    {tr(single ? 'You' : 'Guidance')} · <Cited text={i.text} />
                  </div>
                ))}
            </div>
          ))}
        </Block>
        {canReply && (
          <ReplyForm
            box={replyBox}
            busy={busy}
            followup={x.status === 'completed'}
            act={act}
          />
        )}
      </>
    )
  }
  function content() {
    if (page === 'Overview' && query)
      return (
        <>
          {section(
            'Matching ideas',
            'Ideas',
            b.ideas.filter((i) => matches(i, query)),
            ideaRow,
          )}
          {section(
            'Matching papers',
            'Literature',
            b.papers.filter((p) => matches(p, query)),
            paperRow,
          )}
        </>
      )
    if (page === 'Overview')
      return (
        <>
          <div className="metrics">
            {[
              ['Tasks', running.length, 'In progress'],
              ['Inbox', inbox.length, 'Needs review'],
              ['Ideas', b.ideas.length, 'Research ideas'],
              ['Literature', b.papers.length, 'Papers'],
            ].map(([p, n, l]) => (
              <button key={p} onClick={() => show(p)}>
                <strong>{n}</strong>
                {tr(l)}
              </button>
            ))}
          </div>
          {section(
            'Needs attention',
            'Inbox',
            inbox,
            taskRow,
            'All caught up.',
          )}
          {section(
            'In progress',
            'Tasks',
            running,
            taskRow,
            'No tasks in flight. Open an idea to queue an exploration.',
          )}
          {section(
            'Recently completed',
            'Tasks',
            done,
            taskRow,
            'Completed explorations will appear here.',
          )}
          {section(
            'Priority ideas',
            'Ideas',
            b.ideas.filter((i) => i.priority === 'Tier-S' || !i.priority),
            ideaRow,
          )}
        </>
      )
    if (page === 'Lineage')
      return <Tree b={b} query={query} select={(p) => choose('paper', p)} />
    if (page === 'Literature')
      return list(
        b.papers.filter((p) => matches(p, query)),
        paperRow,
      )
    if (page === 'Ideas')
      return (
        <>
          <div className="toolbar">
            {options.map((t) => (
              <button
                key={t}
                className={t === tier ? 'on' : ''}
                onClick={() => setTier(t)}
              >
                {tr(t)}
              </button>
            ))}
          </div>
          {list(
            b.ideas.filter(
              (i) =>
                matches(i, query) && (tier === 'All' || i.priority === tier),
            ),
            ideaRow,
          )}
        </>
      )
    if (page === 'Matrix')
      return !matrix ? (
        <Empty>{tr('No matrix yet.')}</Empty>
      ) : (
        <>
          <div className="toolbar">
            <select
              value={matrixIndex}
              onChange={(e) => setMatrixIndex(+e.target.value)}
            >
              {b.matrices.map((m, i) => (
                <option key={m.id} value={i}>
                  {m.name}
                </option>
              ))}
            </select>
            <small>{tr('Indexed papers · Ideas · Active tasks')}</small>
          </div>
          <div className="grid">
            <table>
              <thead>
                <tr>
                  <th>{tr('Research map')}</th>
                  {matrix.columns.map((c) => (
                    <th key={c.id}>{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrix.rows.map((r) => (
                  <tr key={r.id}>
                    <th>{r.label}</th>
                    {matrix.columns.map((col) => {
                      const cell = matrix.cells.find(
                        (c) => c.column_id === col.id && c.row_id === r.id,
                      )
                      if (!cell) return <td key={col.id}>—</td>
                      const ideas = ideasAt(matrix, cell),
                        n = running.filter((t) =>
                          ideas.includes(ideaFor(t)),
                        ).length
                      return (
                        <td key={col.id}>
                          <button
                            title={cellLabel(matrix, cell)}
                            className={cell.paper_ids.length ? 'covered' : ''}
                            onClick={() => choose('cell', cell)}
                          >
                            <strong>{cell.paper_ids.length}</strong>
                            <span>{ideas.length}</span>
                            {n > 0 && <b>{n}</b>}
                          </button>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <small>
            {tr(
              'Empty cells indicate gaps in this collection. Open any cell to inspect its evidence.',
            )}
          </small>
        </>
      )
    return list(
      (page === 'Inbox' ? inbox : tasks).filter((t) =>
        matches([t, ideaFor(t)], query),
      ),
      taskRow,
    )
  }
  function panel(type, item, linked) {
    return (
      <aside
        className="detail"
        key={(linked ? 'linked-' : '') + type + item.id}
        hidden={!!reading && !linked}
      >
        <header>
          {linked ? (
            <button
              autoFocus
              onClick={backToReference}
              aria-label={tr('Back to reference')}
              title={tr('Back to reference')}
            >
              <ArrowLeft />
              {tr('Back')}
            </button>
          ) : (
            <>
              <PanelRight />
              {tr(type)} · {short(item.id)}
            </>
          )}
          <div className="spacer" />
          <Preferences />
          <button
            aria-label={tr('Close')}
            onClick={() => (linked ? show('Literature') : setFocus(null))}
          >
            <X />
          </button>
        </header>
        <article>
          {error && <div role="alert">{tr(error)}</div>}
          {detail(item, type)}
        </article>
      </aside>
    )
  }
  return (
    <div className="shell">
      {menu && (
        <button
          className="shade"
          aria-label={tr('Close menu')}
          onClick={() => setMenu(false)}
        />
      )}
      <nav className={menu ? 'visible' : ''}>
        <div className="logo">
          <Layers />
          Forma <span>Landscape</span>
        </div>
        {nav('Overview')}
        {nav('Inbox', inbox.length)}
        {nav('Tasks', tasks.length)}
        <h4>{tr('Research')}</h4>
        {nav('Matrix', b.matrices.length)}
        {nav('Ideas', b.ideas.length)}
        {nav('Literature', b.papers.length)}
        {nav('Lineage')}
        <footer>
          <small>{client ? repo : tr(repo)}</small>
          <button onClick={close}>
            <LogOut />
            {tr(client ? 'Disconnect' : 'Exit example')}
          </button>
        </footer>
      </nav>
      <div className="workspace">
        <header>
          <button
            className="burger"
            onClick={() => setMenu(true)}
            aria-label={tr('Menu')}
          >
            <Menu />
          </button>
          <b>{b.landscape.name}</b>
          <ChevronRight />
          {tr(page)}
          <div className="spacer" />
          <Preferences />
          {client ? (
            <button
              title={tr('Refresh tasks')}
              disabled={busy}
              onClick={() => sync()}
            >
              <RefreshCw />
              <small>
                {busy
                  ? tr('Syncing')
                  : new Date(synced).toLocaleTimeString(locale)}
              </small>
            </button>
          ) : (
            <Tag value="Example" />
          )}
        </header>
        <div className="desk">
          <div className="title">
            <h1>{tr(page)}</h1>
            {page !== 'Matrix' && (
              <label className="search">
                <Search />
                <input
                  ref={search}
                  placeholder={tr('Search')}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <small>⌘K</small>
              </label>
            )}
          </div>
          {error && !focus && <div role="alert">{tr(error)}</div>}
          {content()}
        </div>
      </div>
      {focus && (
        <Citations papers={b.papers} open={openReference}>
          <button
            className="shade"
            aria-label={tr('Dismiss')}
            onClick={backToReference}
          />
          {panel(focus.type, selected, false)}
          {reading && panel('paper', reading, true)}
        </Citations>
      )}
    </div>
  )
}
