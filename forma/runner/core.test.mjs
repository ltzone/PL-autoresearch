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
