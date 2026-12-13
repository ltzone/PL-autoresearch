import React, { useEffect, useState } from 'react'
import {
  active,
  deadline,
  log,
  maxMinutes,
  maxRounds,
  stopping,
  t3Turn,
  latest,
} from '../shared/workspace.mjs'
import { Clock, Play } from 'lucide-react'

export function QueueForm({ busy, allowTimed, source, submit }) {
  const [continuous, setContinuous] = useState(false)
  return (
    <form
      className="action queue"
      onSubmit={(e) => {
        e.preventDefault()
        const fields = new FormData(e.currentTarget)
        submit(
          fields.get('note'),
          continuous
            ? {
                minutes: Number(fields.get('minutes')),
                parent: fields.get('parent'),
              }
            : {},
        )
      }}
    >
      {allowTimed && (
        <div className="run-mode" role="group" aria-label="E1 mode">
          <button
            type="button"
            aria-pressed={!continuous}
            onClick={() => setContinuous(false)}
          >
            Single run
          </button>
          <button
            type="button"
            aria-pressed={continuous}
            onClick={() => setContinuous(true)}
          >
            Continuous
          </button>
        </div>
      )}
      {continuous ? (
        <>
          <label className="minutes">
            <Clock />
            Time budget
            <input
              type="number"
              name="minutes"
              required
              min="1"
              max={maxMinutes}
              step="1"
              defaultValue="30"
            />
            min
          </label>
          <small>
            1–{maxMinutes} minutes from first pickup, including time awaiting
            guidance. Up to {maxRounds} rounds on this idea. Rounds share one T3
            thread. The runner saves each finding to private GitHub and requests
            a stop at the deadline.
          </small>
          {source && (
            <label>
              <input
                type="checkbox"
                name="parent"
                value={source.exploration_id}
              />{' '}
              Continue from the latest report
            </label>
          )}
        </>
      ) : (
        <small>One E1 screening in a new T3 thread.</small>
      )}
      <textarea
        name="note"
        maxLength="3000"
        placeholder={
          continuous
            ? 'What should the agent investigate or try to refute?'
            : 'Optional guidance for the runner'
        }
      />
      <button disabled={busy} className="primary">
        <Play />
        {continuous ? 'Queue timed E1' : 'Queue E1 exploration'}
      </button>
    </form>
  )
}

export function TimedProgress({ a, task, busy, onStop }) {
  const [time, setTime] = useState(Date.now)
  const end = deadline(a, task)
  const running = active(task)
  useEffect(() => {
    if (!running || !Number.isFinite(end)) return
    const timer = setInterval(() => setTime(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [end, running])
  const seconds = Math.max(0, Math.ceil((end - time) / 1000))
  const round = a.runs.filter((r) => r.task_id === task.id).length
  const events = log(a, task)
  const ref = t3Turn(a, task)
  const link =
    typeof ref?.link === 'string' &&
    ref.link.startsWith('https://app.t3.codes/threads/')
      ? ref.link
      : null
  const harness = latest(a, task)?.harness
  const stopRequested = stopping(a, task)
  const status = !running
    ? events.at(-1)?.text || 'Cancelled before pickup.'
    : stopRequested
      ? 'Stop requested. Waiting for runner.'
      : !round
        ? 'Timer starts at first pickup.'
        : !seconds
          ? 'Budget reached. Waiting for stop confirmation.'
          : Math.floor(seconds / 60) +
            ':' +
            String(seconds % 60).padStart(2, '0') +
            ' left · ends ' +
            new Date(end).toLocaleTimeString()
  return (
    <section className="budget">
      <strong>
        Continuous · {task.budget_minutes} min · {round} / {maxRounds} rounds
      </strong>
      {link ? (
        <a href={link} target="_blank" rel="noopener noreferrer">
          Open in T3 ↗
        </a>
      ) : (
        harness && <small>{harness}</small>
      )}
      <div>{status}</div>
      {running && !round && (
        <small>Requires a connected T3 runner on your Mac.</small>
      )}
      {running && round > 0 && (
        <progress
          aria-label="Elapsed budget"
          max={task.budget_minutes * 60}
          value={Math.max(0, task.budget_minutes * 60 - seconds)}
        />
      )}
      {task.status === 'waiting' && (
        <div>{events.findLast((e) => e.kind === 'checkpoint')?.text}</div>
      )}
      {onStop &&
        ['running', 'waiting'].includes(task.status) &&
        seconds > 0 &&
        !stopRequested && (
          <button disabled={busy} onClick={onStop}>
            Stop exploration
          </button>
        )}
    </section>
  )
}
