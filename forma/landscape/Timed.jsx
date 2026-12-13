import Message from './Message'
import { useUI } from './Preferences'
import React, { useEffect, useState } from 'react'
import {
  active,
  deadline,
  log,
  maxMinutes,
  maxRounds,
  stopping,
  t3Turn,
  t3WebLink,
  latest,
} from '../shared/workspace.mjs'
import { Clock, Play } from 'lucide-react'

export function QueueForm({ busy, allowTimed, source, submit }) {
  const { tr, locale } = useUI()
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
        <div className="run-mode" role="group" aria-label={tr('E1 mode')}>
          <button
            type="button"
            aria-pressed={!continuous}
            onClick={() => setContinuous(false)}
          >
            {tr('Single run')}
          </button>
          <button
            type="button"
            aria-pressed={continuous}
            onClick={() => setContinuous(true)}
          >
            {tr('Continuous')}
          </button>
        </div>
      )}
      {continuous ? (
        <>
          <label className="minutes">
            <Clock />
            {tr('Time budget')}
            <input
              type="number"
              name="minutes"
              required
              min="1"
              max={maxMinutes}
              step="1"
              defaultValue="30"
            />
            {tr('min')}
          </label>
          <small>
            {locale === 'zh-CN' ? (
              `首次领取后计时 1–${maxMinutes} 分钟，包含等待指导的时间。最多 ${maxRounds} 轮，沿用同一条 T3 线程。每轮结果保存至 GitHub 私有仓库，到点请求停止。`
            ) : (
              <>
                1–{maxMinutes} minutes from first pickup, including time
                awaiting guidance. Up to {maxRounds} rounds on this idea. Rounds
                share one T3 thread. The runner saves each finding to private
                GitHub and requests a stop at the deadline.
              </>
            )}
          </small>
          {source && (
            <label>
              <input
                type="checkbox"
                name="parent"
                value={source.exploration_id}
              />{' '}
              {tr('Continue from the latest report')}
            </label>
          )}
        </>
      ) : (
        <small>
          {tr(
            allowTimed
              ? 'Start a new T3 thread. You can send follow-ups from the task after each reply.'
              : 'One E1 screening in a new T3 thread.',
          )}
        </small>
      )}
      <textarea
        name="note"
        maxLength="3000"
        placeholder={
          continuous
            ? tr('What should the agent investigate or try to refute?')
            : tr('Optional guidance for the runner')
        }
      />
      <button disabled={busy} className="primary">
        <Play />
        {tr(continuous ? 'Queue timed E1' : 'Queue E1 exploration')}
      </button>
    </form>
  )
}

export function TimedProgress({ a, task, busy, onStop }) {
  const { tr, locale } = useUI()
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
  const link = t3WebLink(t3Turn(a, task))
  const harness = latest(a, task)?.harness
  const stopRequested = stopping(a, task)
  const status = !running
    ? events.at(-1)?.text || tr('Cancelled before pickup.')
    : stopRequested
      ? tr('Stop requested. Waiting for runner.')
      : !round
        ? tr('Timer starts at first pickup.')
        : !seconds
          ? tr('Budget reached. Waiting for stop confirmation.')
          : Math.floor(seconds / 60) +
            ':' +
            String(seconds % 60).padStart(2, '0') +
            (locale === 'zh-CN' ? ' 后结束 · 截止于 ' : ' left · ends ') +
            new Date(end).toLocaleTimeString(locale)
  return (
    <section className="budget">
      <strong>
        {tr('Continuous')} · {task.budget_minutes} {tr('min')} · {round} /{' '}
        {maxRounds} {tr('rounds')}
      </strong>
      {link ? (
        <a href={link} target="_blank" rel="noopener noreferrer">
          {tr('Open in T3 ↗')}
        </a>
      ) : (
        harness && <small>{harness}</small>
      )}
      {!running && events.length ? (
        <Message text={status} />
      ) : (
        <div>{status}</div>
      )}
      {running && !round && (
        <small>{tr('Requires a connected T3 runner on your Mac.')}</small>
      )}
      {running && round > 0 && (
        <progress
          aria-label={tr('Elapsed budget')}
          max={task.budget_minutes * 60}
          value={Math.max(0, task.budget_minutes * 60 - seconds)}
        />
      )}
      {task.status === 'waiting' && (
        <Message text={events.findLast((e) => e.kind === 'checkpoint')?.text} />
      )}
      {onStop &&
        ['running', 'waiting'].includes(task.status) &&
        seconds > 0 &&
        !stopRequested && (
          <button disabled={busy} onClick={onStop}>
            {tr('Stop exploration')}
          </button>
        )}
    </section>
  )
}
