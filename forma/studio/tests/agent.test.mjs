import test from 'node:test'
import assert from 'node:assert/strict'
import { filterRollout } from '../../agent/harness.mjs'
import { localPapers, propose, searchResult } from '../../agent/tools.mjs'
import { agentRequest, command, heartbeat } from '../../api/codex.mjs'
import { empty, latest, fork, uid } from '../src/model.ts'
import { requestFor, applyOutcome } from '../src/runs.ts'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'

test('restore retains user messages and final answers, omitting tool I/O and private reasoning', () => {
  const data = [
    { type: 'message', role: 'user', text: 'request' },
    { type: 'message', role: 'assistant', phase: 'final_answer', text: 'result' },
    { type: 'message', role: 'assistant', phase: 'commentary', text: 'discard' },
    { type: 'reasoning', text: 'discard' },
    { type: 'custom_tool_call_output', text: 'discard' },
  ]
  const state = filterRollout(
    data.map((payload) => JSON.stringify({ type: 'response_item', payload })).join('\n'),
  )
  assert.match(state, /request/)
  assert.match(state, /result/)
  assert.doesNotMatch(state, /discard/)
})
test('agent controls and checkpoint ids stay scoped to opted-in theory jobs', async () => {
  const request = {
    mode: 'theory',
    engine: 'codex',
    web: 'false',
    previous: uid(),
    path: 'untrusted',
    state: 'untrusted',
  }
  assert.deepEqual(agentRequest(request), {
    engine: 'codex',
    previous: request.previous,
    web: false,
    opening: false,
  })
  assert.deepEqual(agentRequest({ ...request, mode: 'Lean' }), {})
  assert.throws(() => agentRequest({ ...request, previous: '../other' }))
  await assert.rejects(
    heartbeat(
      {
        doc() {
          throw Error('unreachable')
        },
      },
      { path: 'invalid', ticket: 'x' },
    ),
    { http: 403 },
  )
  const db = {
    runTransaction: (f) =>
      f({ get: async () => ({ data: () => ({ status: 'done', engine: 'codex' }) }) }),
  }
  await assert.rejects(
    command(
      db,
      { collection: () => ({ doc: () => ({}) }) },
      { action: 'stop', id: uid(), eventId: uid() },
    ),
    { http: 409 },
  )
})
test('a claim of searching without a completed search event is rejected', () => {
  const message = {
    type: 'message',
    content: [{ text: 'Claim', annotations: [{ url: 'javascript:alert(1)' }] }],
  }
  assert.throws(() => searchResult([message]))
  const item = {
    type: 'web_search_call',
    status: 'completed',
    action: { sources: [{ url: 'https://example.org/' }] },
  }
  assert.deepEqual(searchResult([item, message]), { text: 'Claim', links: ['https://example.org/'] })
})
test('only literal matches in text papers are reported', async () => {
  const d = await mkdtemp(tmpdir() + '/forma-papers-')
  try {
    await writeFile(d + '/paper.txt', 'A & B')
    await writeFile(d + '/other.md', 'A & B')
    assert.equal((await localPapers('a & b', pathToFileURL(d + '/'))).hits.length, 1)
  } finally {
    await rm(d, { recursive: true })
  }
})
test('proposal awaits review and fork continues from the selected model response', () => {
  const b = empty('Research'),
    spec = latest(b)
  const q = {
    id: uid(),
    role: 'Expert',
    body: 'draft',
    channel: 'theory',
    version: spec.id,
    pending: true,
    engine: 'codex',
    web: true,
  }
  b.messages.push(q)
  const proposal = propose(spec, { blockId: '', name: 'Draft', text: 'A & B' })
  assert.equal(spec.blocks.length, 1)
  assert.throws(() => propose(spec, { blockId: 'other', name: 'x', text: 'y' }))
  const reply = applyOutcome(b, q.id, {
    status: 'done',
    result: { model: 'model', agent: { steers: [], events: [] }, output: 'Review', proposal },
  })
  assert.equal(reply.versions.length, 1)
  assert.equal(reply.messages[1].proposal.blocks.length, 2)
  const child = fork(reply, 'Child', spec.id, reply.messages[1].id)
  const next = { ...q, id: uid(), web: false }
  child.messages.push(next)
  assert.equal(requestFor(child, next).previous, q.id)
  assert.equal(requestFor(child, next).web, false)
  assert.equal(requestFor(child, { ...next, engine: 'responses' }).engine, undefined)
})
