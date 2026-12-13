import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, GitBranch, LockKeyhole, Layers } from 'lucide-react'
import '@fontsource-variable/inter/index.css'
import { workspace, browserRequest, collections } from '../shared/workspace.mjs'
import sample from '../../protocol/examples/landscape.json'
import Board from './Board'
import './style.css'

function Connect({ open }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  async function submit(e) {
    e.preventDefault()
    const f = e.currentTarget
    const data = new FormData(f)
    setBusy(true)
    setError('')
    try {
      const repo = data.get('repo').trim()
      const client = workspace(
        repo,
        data.get('landscape').trim(),
        browserRequest(data.get('key').trim()),
      )
      const b = await client.catalog()
      const initial = await client.activity()
      open({ b, client, initial, repo })
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
      f.reset()
    }
  }
  function demo() {
    open({
      b: sample,
      initial: {
        value: Object.fromEntries(collections.map((k) => [k, sample[k]])),
      },
      repo: 'Read-only example',
    })
  }
  return (
    <main className="landing">
      <form onSubmit={submit} autoComplete="off">
        <div className="logo">
          <Layers size={22} /> Forma <span>/ Landscape</span>
        </div>
        <h1>Open your workspace</h1>
        <p>
          Your research lives in a private GitHub repository. This browser
          connects directly to GitHub.
        </p>
        <label>
          Repository
          <input
            name="repo"
            required
            placeholder="owner/repository"
            spellCheck={false}
          />
        </label>
        <label>
          Landscape
          <input name="landscape" defaultValue="dit" required />
        </label>
        <label>
          GitHub fine-grained token
          <input
            type="password"
            autoComplete="off"
            name="key"
            required
            placeholder="Repository access only"
          />
        </label>
        <small>
          <LockKeyhole size={13} /> Kept in memory until reload or disconnect.
        </small>
        <p>
          <a
            target="_blank"
            rel="noreferrer"
            href="https://github.com/settings/personal-access-tokens/new"
          >
            Create a token
          </a>{' '}
          for this repository only. Give Contents read access to browse, read
          and write to queue and review.
        </p>
        {error && <div role="alert">{error}</div>}
        <button className="primary" disabled={busy}>
          {busy ? 'Connecting…' : 'Open landscape'}
          <ArrowRight size={16} />
        </button>
        <button type="button" className="sample" disabled={busy} onClick={demo}>
          Explore a synthetic example
        </button>
      </form>
      <aside className="art" aria-hidden="true">
        <svg viewBox="0 0 560 570">
          <defs>
            <pattern
              id="grid"
              width="48"
              height="48"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M48 0H0V48"
                fill="none"
                stroke="#c3bcf5"
                strokeWidth=".6"
              />
            </pattern>
          </defs>
          <rect width="560" height="570" fill="url(#grid)" opacity=".5" />
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i} transform={'translate(0 ' + (i * 48 - 96) + ')'}>
              <path
                d="M0 240H96Q144 240 144 288T192 336H288Q336 336 336 288T384 240H560"
                fill="none"
                stroke={i === 2 ? '#574bc9' : '#aca5df'}
                strokeWidth={i === 2 ? 3 : 1.5}
              />
              {[48, 192, 288, 432].map((x) => (
                <circle
                  key={x}
                  cx={x}
                  cy={x < 96 || x > 300 ? 240 : 336}
                  r={i === 2 ? 6 : 4}
                  stroke="#7669d4"
                  strokeWidth="2"
                  fill={i === 2 ? '#6755cb' : '#f3f2fc'}
                />
              ))}
            </g>
          ))}
        </svg>
        <div>
          <GitBranch size={16} /> Literature &nbsp; / &nbsp; Ideas &nbsp; /
          &nbsp; Explorations
        </div>
      </aside>
    </main>
  )
}
function App() {
  const [session, set] = useState()
  return session ? (
    <Board {...session} close={() => location.reload()} />
  ) : (
    <Connect open={set} />
  )
}
createRoot(document.getElementById('root')).render(<App />)
