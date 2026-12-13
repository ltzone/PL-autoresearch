import { readFileSync, rmSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { check } from '../shared/workspace.mjs'
import { home, savePrivate } from './local.mjs'
import { connect as localConnect, projectFor } from './mcp.mjs'

const finished = new Set([
  'completed',
  'failed',
  'interrupted',
  'cancelled',
  'rolled_back',
])
const titleFor = (taskId) => 'Forma · ' + taskId
const marker = (id) => 'Forma E1 round ' + id
const read = (api, threadId) =>
  api.call('t3_thread_read', {
    threadId,
    limit: 12,
    runLimit: 8,
    maxCharsPerItem: 16000,
  })
const owned = (state, turn) =>
  state.recentRuns.find((r) => r.runId === turn.runId)
function assertThread(state, turn) {
  check(
    state.thread.threadId === turn.threadId &&
      state.thread.projectId === turn.projectId,
    'Unexpected T3 project or thread.',
  )
}

// Keep the timer independent of slow GitHub writes and T3 read requests.
// An interrupt acknowledgement is not proof that the provider stopped.
export async function interrupt(api, turn, reason) {
  check(turn.threadId && turn.runId, 'Cannot stop an unidentified turn.')
  const result = await api.call('t3_thread_interrupt', {
    threadId: turn.threadId,
    runId: turn.runId,
    reason,
    clientRequestId: 'stop-' + turn.id,
  })
  check(
    result.threadId === turn.threadId &&
      (!result.runId || result.runId === turn.runId),
    'Unexpected interrupt target.',
  )
  if (result.runId === turn.runId && finished.has(result.status)) return true
  const state = await read(api, turn.threadId)
  assertThread(state, turn)
  return finished.has(owned(state, turn)?.status)
}

function outcome(state, turn) {
  assertThread(state, turn)
  const run = owned(state, turn)
  // Right after a send, a read can still show only the previous turn.
  if (!run || !finished.has(run.status)) return null
  if (state.thread.latestRunId !== turn.runId) return { reason: 'takeover' }
  if (run.status !== 'completed') return { reason: 'interrupted' }
  const messages = state.items.filter(
    (m) =>
      m.runId === turn.runId &&
      !m.textTruncated &&
      (m.type.includes('assistant') ||
        m.role === 'assistant' ||
        m.createdBy === 'agent'),
  )
  for (const msg of messages.sort((a, b) => b.position - a.position)) {
    try {
      const answer = JSON.parse(
        msg.text.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''),
      )
      if (answer?.decision) return { answer }
    } catch {}
  }
  return { reason: 'invalid' }
}

export function supervise(
  turn,
  getApi,
  save,
  { pollMs = 2500, retryMs = 2000 } = {},
) {
  let timer,
    retry,
    resolveStop,
    stopped = false,
    closed = false
  const stopResult = new Promise((resolve) => {
    resolveStop = resolve
  })
  async function stop(reason) {
    if (closed || stopped) return
    stopped = true
    turn.reason = reason
    try {
      save(turn)
    } catch {
      // A failed journal write cannot be allowed to suppress an interrupt.
    }
    try {
      for (let i = 0; i < 3; i++) {
        try {
          const api = await getApi(i > 0)
          if (
            await interrupt(
              api,
              turn,
              reason === 'stop'
                ? 'Forma manual stop'
                : 'Forma time budget reached',
            )
          ) {
            resolveStop({ reason })
            return
          }
        } catch {}
        await sleep(retryMs)
      }
      // Leave the journal and remote claim active. The next poll retries.
      resolveStop({ reason: 'unconfirmed' })
    } finally {
      clearTimeout(timer)
    }
  }
  function arm() {
    const remaining = turn.end - Date.now()
    if (turn.reason || remaining <= 0) void stop(turn.reason || 'timeout')
    else timer = setTimeout(arm, Math.min(remaining, 1000))
  }
  arm()
  return {
    async watch(shouldStop) {
      let checking = false
      const checkStop = async () => {
        if (checking || closed || stopped) return
        checking = true
        try {
          if (await shouldStop()) void stop('stop')
        } catch {
        } finally {
          checking = false
        }
      }
      retry = setInterval(checkStop, Math.max(2 * pollMs, 5000))
      void checkStop()
      for (;;) {
        if (stopped) return stopResult
        let result
        try {
          const api = await getApi()
          const state = await Promise.race([
            read(api, turn.threadId),
            stopResult,
          ])
          if (stopped) return stopResult
          result = outcome(state, turn)
        } catch {
          await getApi(true).catch(() => {})
        }
        if (stopped) return stopResult
        if (result) return result
        await Promise.race([
          sleep(
            Math.min(pollMs, Math.max(1, turn.end - Date.now())),
            undefined,
            { ref: false },
          ),
          stopResult,
        ])
      }
    },
    close() {
      closed = true
      clearTimeout(timer)
      clearInterval(retry)
    },
  }
}

// On a lost acknowledgement, identify our own user message. Never infer
// ownership from the most recent turn or from a mutable title alone.
export async function recover(api, turn) {
  if (!turn.threadId) {
    const { threads } = await api.call('t3_thread_list', {
      projectId: turn.projectId,
      titleContains: titleFor(turn.taskId),
    })
    const matches = threads.filter((t) => t.title === titleFor(turn.taskId))
    if (matches.length !== 1) return null
    turn.threadId = matches[0].threadId
  }
  const state = await read(api, turn.threadId)
  assertThread(state, turn)
  const msg = state.items.find(
    (m) =>
      m.text?.startsWith(marker(turn.id) + '\n') &&
      m.runId &&
      (m.type.includes('user') || m.role === 'user' || m.createdBy === 'user'),
  )
  if (!msg) return null
  return { ...turn, runId: msg.runId, link: state.thread.link }
}

export function t3Rounds(
  root,
  landscape,
  model,
  provider,
  { connect = localConnect, dir = home } = {},
) {
  const key = createHash('sha256')
    .update(JSON.stringify([root, landscape]))
    .digest('hex')
  const file = join(dir, key + '.json')
  const save = (turn) => savePrivate(file, turn)
  let api, projectId, turn, guard
  const getApi = async (reset = false) => {
    if (reset || !api) api = await connect()
    return api
  }
  function protect() {
    guard = supervise(turn, getApi, save)
  }
  try {
    turn = JSON.parse(readFileSync(file, 'utf8'))
    if (turn.runId) protect()
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  return {
    async ready(end) {
      api = await connect(end)
      const tools = await api.tools()
      for (const name of [
        't3_thread_launch',
        't3_thread_send',
        't3_thread_read',
        't3_thread_interrupt',
      ]) {
        const tool = tools.find((t) => t.name === name)
        check(
          tool &&
            (name !== 't3_thread_interrupt' ||
              tool.inputSchema.properties?.runId),
          'T3 grant lacks ' + name,
        )
      }
      projectId = await projectFor(api, root)
    },
    async round(prompt, options) {
      const { id, taskId, deadline, prior, shouldStop, onStarted, resume } =
        options
      if (turn?.id !== id) {
        guard?.close()
        guard = null
        turn = null
      }
      if (!turn) {
        if (!projectId) projectId = await projectFor(await getApi(), root)
        if (prior)
          check(prior.projectId === projectId, 'Unexpected T3 project.')
        turn = {
          id,
          taskId,
          projectId,
          end: deadline,
          threadId: prior?.threadId,
        }
      }
      if (!turn.runId && resume) {
        const recovered = await recover(await getApi(), turn)
        if (!recovered) {
          if (options.age < 90000)
            throw Error('Reconciling unacknowledged T3 launch.')
          return { reason: 'missing' }
        }
        turn = recovered
      }
      if (!turn.runId) {
        const client = await getApi()
        if (await shouldStop()) return { reason: 'stop' }
        if (prior) {
          const state = await read(client, prior.threadId)
          assertThread(state, prior)
          if (
            prior.projectId !== projectId ||
            state.thread.latestRunId !== prior.runId ||
            state.thread.activeRunId ||
            state.thread.archived
          )
            return { reason: 'takeover' }
        }
        if (Date.now() >= deadline) return { reason: 'timeout' }
        const message =
          marker(id) +
          '\n' +
          prompt +
          '\nReturn only a JSON object with string fields decision, report and next. No Markdown fences. Use an empty next when finished.'
        const common = { clientRequestId: id, message }
        save(turn)
        let reply
        try {
          reply = prior
            ? await client.call('t3_thread_send', {
                ...common,
                threadId: prior.threadId,
                mode: 'queue',
              })
            : await client.call('t3_thread_launch', {
                ...common,
                projectId,
                title: titleFor(taskId),
                runtimeMode: 'approval-required',
                modelSelection: { instanceId: provider, model },
              })
        } catch (error) {
          // A successful launch may outlive its HTTP response. Reconcile
          // immediately, without sending a second prompt.
          reply = await recover(await getApi(true), turn)
          if (!reply) throw error
        }
        check(
          reply.threadId &&
            reply.runId &&
            (prior
              ? reply.threadId === prior.threadId
              : reply.projectId === projectId),
          'T3 did not confirm the launch.',
        )
        Object.assign(turn, {
          threadId: reply.threadId,
          runId: reply.runId,
          link: reply.link || prior?.link,
        })
      }
      if (!guard) protect()
      try {
        save(turn)
      } catch {
        // The launch intent is already durable. Keep watching this turn.
      }
      const ref = {
        id,
        threadId: turn.threadId,
        runId: turn.runId,
        projectId: turn.projectId,
        link: turn.link,
      }
      const writing = onStarted(ref).catch(() => {})
      const result = await guard.watch(shouldStop)
      guard.close()
      guard = null
      await writing
      if (result.reason === 'unconfirmed')
        throw Error('T3 stop unconfirmed. Will retry.')
      return { ...result, ref }
    },
    clear(id) {
      if (turn?.id === id) {
        guard?.close()
        guard = null
        turn = null
        rmSync(file, { force: true })
      }
    },
  }
}
