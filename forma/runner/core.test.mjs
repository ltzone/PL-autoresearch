import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { emptyActivity, enqueue, decide } from '../shared/workspace.mjs'
import { tick } from './core.mjs'

function fixture() {
  const b = JSON.parse(
    readFileSync(
      new URL('../../protocol/examples/landscape.json', import.meta.url),
    ),
  )
  Object.assign(b, emptyActivity(), { artifacts: [], verifications: [] })
  let state = { sha: 0, value: emptyActivity() }
  enqueue(state.value, b, 'i1', '', 'job')
  const store = {
    async catalog() {
      return b
    },
    async activity() {
      return structuredClone(state)
    },
    async write(snapshot, change) {
      if (snapshot.sha !== state.sha) throw Error('conflict')
      const value = structuredClone(snapshot.value)
      change(value)
      state = { sha: state.sha + 1, value }
      return structuredClone(state)
    },
  }
  const adapter = {
    starts: [],
    ready: async () => {},
    async start(title, input) {
      this.starts.push({ title, input })
      return { threadId: 'demo' }
    },
    async inspect() {
      return {
        thread: { latestRunId: 'r', status: 'completed', model: 'stub' },
        messages: [
          {
            role: 'assistant',
            runId: 'r',
            text: this.answer || 'Open question',
          },
        ],
      }
    },
  }
  return {
    store,
    adapter,
    b,
    step: () => tick(store, adapter, 'worker'),
    data: () => state.value,
    act: async (action) =>
      store.write(await store.activity(), (v) =>
        decide(v, 'job', action, 'Try another case'),
      ),
  }
}

test('two workers cannot launch the same task, even on simultaneous ticks', async () => {
  const f = fixture()
  const result = await Promise.allSettled([f.step(), f.step()])
  assert.equal(result.filter((x) => x.status === 'rejected').length, 1)
  assert.equal(f.adapter.starts.length, 1)
  assert.equal(await f.step(), 'completed')
  assert.equal(await f.step(), 'idle')
  assert.equal(f.data().explorations[0].outcome, 'open')
  await f.act('archive')
  assert.equal(f.data().reviews.length, 1)
})
test('model question freezes a checkpoint and guidance resumes as a fresh attempt', async () => {
  const f = fixture()
  await f.step()
  f.adapter.answer = 'NEEDS_INPUT What should be tried?'
  assert.equal(await f.step(), 'waiting')
  assert.equal(await f.step(), 'idle')
  await f.act('guide')
  await f.step()
  assert.match(f.adapter.starts[1].input, /Try another case/)
  f.adapter.answer = 'Still open'
  assert.equal(await f.step(), 'completed')
  assert.equal(f.data().interventions.length, 1)
  assert.equal(f.data().runs.length, 2)
})
test('interruption preserves evidence and requires explicit retry', async () => {
  const f = fixture()
  await f.step()
  f.adapter.inspect = async () => ({
    thread: { status: 'interrupted' },
    messages: [],
  })
  assert.equal(await f.step(), 'interrupted')
  assert.equal(await f.step(), 'idle')
  await f.act('retry')
  await f.step()
  assert.equal(f.data().runs[0].status, 'interrupted')
  assert.equal(f.data().runs[1].status, 'running')
})
test('loss of launch acknowledgment is reconciled without re-dispatch', async () => {
  const f = fixture()
  f.adapter.start = async () => {
    throw Error('lost reply')
  }
  await assert.rejects(f.step(), /lost reply/)
  assert.equal(await f.step(), 'completed')
  assert.equal(f.data().runs.length, 1)
})
test('stale input and incompatible tasks are not sent to the model', async () => {
  const f = fixture()
  f.b.landscape.revision++
  await assert.rejects(f.step(), /Stale/)
  assert.equal(f.adapter.starts.length, 0)
})
test('offline T3 leaves the job queued and does not spend a run', async () => {
  const f = fixture()
  f.adapter.ready = async () => {
    throw Error('offline')
  }
  await assert.rejects(f.step(), /offline/)
  assert.equal(f.data().runs.length, 0)
  assert.equal(f.data().tasks[0].status, 'queued')
})

function timedFixture(round) {
  const f = fixture()
  f.data().tasks[0].budget_minutes = 10
  f.adapter.model = 'stub'
  f.adapter.round = round
  return f
}
const answer = (decision, report = 'A counterexample', next = 'Check B') => ({
  answer: { decision, report, next },
})

test('timed E1 continues one idea and freezes each result under a single deadline', async () => {
  const calls = []
  const f = timedFixture(async (input, { deadline }) => {
    calls.push({ input, deadline })
    if (calls.length === 1) return answer('continue')
    assert.match(input, /A counterexample/)
    assert.match(input, /Check B/)
    return answer('done', 'Revised rule', '')
  })
  assert.equal(await f.step(), 'completed')
  assert.equal(calls.length, 2)
  assert.equal(calls[0].deadline, calls[1].deadline)
  assert.equal(
    calls[0].deadline,
    Date.parse(f.data().runs[0].started_at) + 600000,
  )
  assert.equal(f.data().explorations[0].finding, 'Revised rule')
  assert.equal(f.data().events.filter((e) => e.kind === 'finding').length, 2)
  assert.equal(f.adapter.starts.length, 0)
  assert.equal(await f.step(), 'idle')
  enqueue(f.data(), f.b, 'i1', '', 'next', {
    minutes: 3,
    parent: f.data().explorations[0].id,
  })
  f.adapter.round = async (input) => {
    assert.match(input, /Revised rule/)
    return answer('stalled')
  }
  assert.equal(await f.step(), 'completed')
  assert.equal(f.data().runs.length, 3)
})
test('guidance continues with the original deadline and checkpoint', async () => {
  let end
  const f = timedFixture(async (input, { deadline }) => {
    end = deadline
    return answer('question', 'Incomplete', 'Which branch?')
  })
  assert.equal(await f.step(), 'waiting')
  await f.act('guide')
  f.adapter.round = async (input, { deadline }) => {
    assert.equal(deadline, end)
    assert.match(input, /Try another case/)
    assert.match(input, /Which branch/)
    return answer('done')
  }
  assert.equal(await f.step(), 'completed')
  assert.equal(f.data().runs.length, 2)
})
test('expiry during a question or after a claim cannot restart the budget', async () => {
  for (const stage of ['waiting', 'running', 'queued']) {
    const f = timedFixture(async () => answer('question'))
    assert.equal(await f.step(), 'waiting')
    f.data().tasks[0].status = stage
    const r = f.data().runs[0]
    r.started_at = new Date(Date.now() - 610000).toISOString()
    if (stage === 'running') {
      r.status = 'running'
      delete r.ended_at
    }
    if (stage === 'waiting') await assert.rejects(f.act('guide'), /Time budget/)
    assert.equal(await f.step(), 'expired')
    assert.equal(f.data().runs.length, 1)
    assert.match(f.data().events.at(-1).text, /Time budget/)
    assert.equal(await f.step(), 'idle')
  }
})
test('a cutoff preserves the last complete report', async () => {
  let calls = 0
  const f = timedFixture(async () =>
    ++calls === 1 ? answer('continue') : { reason: 'timeout' },
  )
  assert.equal(await f.step(), 'completed')
  assert.equal(f.data().runs.at(-1).status, 'interrupted')
  assert.match(f.data().explorations[0].finding, /counterexample/)
  assert.match(f.data().events.at(-1).text, /Time budget/)
})
test('stop wins concurrent writes, no duplicate dispatch or restart', async () => {
  let calls = 0
  const f = timedFixture(async (_, options) => {
    calls++
    assert.equal(await f.step(), 'running')
    await f.act('stop')
    assert.ok(await options.shouldStop())
    return answer('continue')
  })
  assert.equal(await f.step(), 'cancelled')
  assert.equal(calls, 1)
  await assert.rejects(f.act('retry'), /explicit budget/)
  assert.equal(await f.step(), 'idle')
})
test('invalid output, repetition and excessive rounds all terminate', async () => {
  for (const [round, status, total] of [
    [async () => ({ answer: { decision: 'continue' } }), 'failed', 1],
    [async () => answer('continue'), 'completed', 2],
    [
      async (_, options) => answer('continue', crypto.randomUUID()),
      'completed',
      24,
    ],
  ]) {
    const f = timedFixture(round)
    assert.equal(await f.step(), status)
    assert.equal(f.data().runs.length, total)
  }
})
test('no over-budget or smoke dispatch', async () => {
  const f = timedFixture(async () => answer('done'))
  f.data().tasks[0].budget_minutes = 241
  await assert.rejects(f.step(), /minutes/)
  f.data().tasks[0].budget_minutes = 1
  f.b.landscape.id = 'smoke'
  await assert.rejects(f.step(), /Only catalog/)
  assert.equal(f.data().runs.length, 0)
})

test('T3 claim stores the exact turn, resumes after a crash and reuses the same thread', async () => {
  const f = timedFixture(async () => assert.fail('No Codex fallback'))
  const calls = []
  f.adapter.t3 = {
    ready: async () => {},
    clear: () => {},
    async round(prompt, options) {
      const { resume, id, prior, deadline } = options
      calls.push({ resume, id, prior, deadline })
      const ref = {
        id,
        runId: 'turn-' + id,
        threadId: 't3',
        projectId: 'project',
        link: 'https://app.t3.codes/threads/test/t3',
      }
      await options.onStarted(ref)
      if (calls.length === 1) throw Error('runner restart')
      if (resume) return { ...answer('continue'), ref }
      return { ...answer('done', 'Final synthesis', ''), ref }
    },
  }
  await assert.rejects(f.step(), /runner restart/)
  assert.equal(f.data().tasks[0].status, 'running')
  assert.equal(f.data().runs[0].harness, 'T3 MCP')
  assert.equal(await f.step(), 'completed')
  assert.equal(calls.length, 3)
  assert.equal(calls[1].id, calls[0].id)
  assert.equal(calls[1].resume, true)
  assert.equal(calls[2].prior.threadId, 't3')
  assert.equal(calls[2].deadline, calls[0].deadline)
  assert.equal(f.data().runs.length, 2)
  assert.equal(
    f.data().events.filter((e) => e.text.startsWith('T3 turn')).length,
    2,
  )
})
test('T3 requires interrupt support before claiming, and confirmed stop before closing', async () => {
  const f = timedFixture(async () => assert.fail('no fallback'))
  f.adapter.t3 = {
    ready: async () => {
      throw Error('needs authorization')
    },
  }
  await assert.rejects(f.step(), /authorization/)
  assert.equal(f.data().runs.length, 0)
  f.adapter.t3 = {
    ready: async () => {},
    clear: () => {},
    round: async () => {
      throw Error('stop unconfirmed')
    },
  }
  await assert.rejects(f.step(), /unconfirmed/)
  f.data().runs[0].started_at = new Date(Date.now() - 610000).toISOString()
  await assert.rejects(f.step(), /unconfirmed/)
  assert.equal(f.data().tasks[0].status, 'running')
  f.adapter.t3.round = async () => ({ reason: 'timeout' })
  assert.equal(await f.step(), 'completed')
  assert.equal(f.data().runs[0].status, 'interrupted')
})
