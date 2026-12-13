import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { client } from './mcp.mjs'
import { t3Rounds, supervise, recover } from './t3.mjs'

const ref = {
  id: 'round1',
  taskId: 'task',
  threadId: 'thread',
  runId: 'our-run',
  projectId: 'p',
}
const answer = { decision: 'continue', report: 'Observation', next: 'Test' }
function state(runId, status = 'completed') {
  return {
    thread: {
      projectId: 'p',
      threadId: 'thread',
      latestRunId: runId,
      activeRunId: status === 'running' ? runId : null,
    },
    recentRuns: [{ runId, status }],
    items: [{ type: 'assistant', text: JSON.stringify(answer), runId }],
  }
}
test('MCP handles JSON, SSE, and a session, refusing tool errors', async () => {
  const api = await client('http://localhost/mcp', 'mock', async (_, opts) => {
    const { id, method, params } = JSON.parse(opts.body)
    if (method === 'initialize')
      return Response.json(
        { id, result: { protocolVersion: '2025-06-18' } },
        { headers: { 'mcp-session-id': 'test' } },
      )
    assert.equal(opts.headers['mcp-session-id'], 'test')
    if (!id) return new Response(null, { status: 202 })
    if (params.name === 'error')
      return Response.json({ id, result: { isError: true } })
    return new Response(
      'data: ' +
        JSON.stringify({ id, result: { structuredContent: { ok: true } } }) +
        '\n\n',
      { headers: { 'content-type': 'text/event-stream' } },
    )
  })
  assert.deepEqual(await api.call('ping', {}), { ok: true })
  await assert.rejects(api.call('error', {}), /declined/)
})
test(
  'an overdue T3 run must be confirmed stopped even when reads and GitHub hang',
  { timeout: 2000 },
  async () => {
    let calls = 0
    const api = {
      async call(name, args) {
        if (name === 't3_thread_read')
          return calls
            ? state(ref.runId, calls > 1 ? 'interrupted' : 'running')
            : new Promise(() => {})
        assert.equal(name, 't3_thread_interrupt')
        assert.equal(args.runId, ref.runId)
        assert.equal(args.threadId, ref.threadId)
        calls++
        return { ...ref, status: 'interrupt_requested' }
      },
    }
    const guard = supervise(
      { ...ref, end: Date.now() + 60 },
      async () => api,
      () => {},
      { retryMs: 10 },
    )
    try {
      assert.equal(
        (await guard.watch(() => new Promise(() => {}))).reason,
        'timeout',
      )
      assert.equal(calls, 2)
    } finally {
      guard.close()
    }
  },
)
test('unconfirmed interrupts do not become completed jobs', async () => {
  const guard = supervise(
    { ...ref, end: Date.now() - 1 },
    async () => {
      throw Error('offline')
    },
    () => {},
    { retryMs: 1 },
  )
  try {
    assert.equal((await guard.watch(() => false)).reason, 'unconfirmed')
  } finally {
    guard.close()
  }
})
test('manual stop and takeover never target the newest unrelated turn', async () => {
  const stops = []
  const api = {
    async call(name, args) {
      if (name === 't3_thread_interrupt') {
        stops.push(args.runId)
        return { ...ref, status: 'interrupted' }
      }
      return {
        ...state('manual', 'running'),
        recentRuns: [{ runId: ref.runId, status: 'completed' }],
      }
    },
  }
  for (const stop of [false, true]) {
    const guard = supervise(
      { ...ref, end: Date.now() + 10000 },
      async () => api,
      () => {},
    )
    try {
      assert.equal(
        (await guard.watch(async () => stop)).reason,
        stop ? 'stop' : 'takeover',
      )
    } finally {
      guard.close()
    }
  }
  assert.deepEqual(stops, [ref.runId])
})
test('recover only matches our own prompt marker', async () => {
  const s = state('manual')
  const api = { call: async () => s }
  assert.equal(await recover(api, ref), null)
  s.items.push({
    type: 'user',
    text: 'Forma E1 round round1\nPayload',
    runId: 'ours',
  })
  assert.equal((await recover(api, ref)).runId, 'ours')
})
test('one thread across rounds, with an identical budget and no resubmission on restart', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'forma-t3-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  let current,
    ref,
    launches = 0,
    sends = 0
  const api = {
    tools: async () =>
      ['launch', 'send', 'read', 'interrupt'].map((x) => ({
        name: 't3_thread_' + x,
        inputSchema: { properties: { runId: {} } },
      })),
    async call(name, args) {
      if (name === 't3_project_list')
        return { projects: [{ workspaceRoot: '/test', id: 'p' }] }
      if (name === 't3_thread_read') return state(current)
      if (name === 't3_thread_launch') {
        launches++
        current = 'first'
      } else if (name === 't3_thread_send') {
        assert.equal(args.threadId, 'thread')
        sends++
        current = 'second'
      } else throw Error(name)
      return { runId: current, threadId: 'thread', projectId: 'p' }
    },
  }
  const make = () =>
    t3Rounds('/test', 'dit', 'model', 'codex', {
      dir,
      connect: async () => api,
    })
  const worker = make()
  const options = {
    taskId: 'task',
    id: 'round1',
    deadline: Date.now() + 10000,
    shouldStop: async () => false,
    onStarted: async (r) => {
      ref = r
    },
  }
  await worker.ready(options.deadline)
  assert.deepEqual((await worker.round('prompt', options)).answer, answer)
  const restarted = make()
  assert.deepEqual(
    (await restarted.round('prompt', { ...options, resume: true, prior: ref }))
      .answer,
    answer,
  )
  restarted.clear('round1')
  assert.deepEqual(
    (await restarted.round('next', { ...options, id: 'round2', prior: ref }))
      .answer,
    answer,
  )
  restarted.clear('round2')
  assert.equal(launches, 1)
  assert.equal(sends, 1)
})
