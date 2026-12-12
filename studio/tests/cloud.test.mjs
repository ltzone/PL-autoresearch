import test from 'node:test'
import assert from 'node:assert/strict'
import { seed, fork, uid, latest } from '../src/model.ts'
import { snapshot } from '../src/workspace.ts'
import { requestFor, applyOutcome } from '../src/runs.ts'

test('drafts never enter the cloud snapshot or model request', () => {
  const lab = seed(),
    branch = lab.branches[1]
  branch.drafts.theory.text = 'never sent'
  const message = {
    ...branch.messages[0],
    id: uid(),
    pending: true,
    target: { version: branch.versions[0].id, quote: '<:₁', block: 'left', start: 1 },
  }
  branch.messages.push({ ...message, id: uid(), channel: 'format', body: 'layout-only' }, message)
  const request = requestFor(branch, message)
  assert.equal(request.spec.id, message.version)
  assert.match(request.question, /<:₁/)
  assert.doesNotMatch(JSON.stringify(request), /never sent|layout-only/)
  assert.doesNotMatch(JSON.stringify(snapshot(lab)), /never sent|drafts/)
  assert.equal(branch.drafts.theory.text, 'never sent')
  const copy = fork(branch, 'copy', latest(branch).id)
  assert(!copy.messages.some((m) => m.pending))
})
test('verification keeps its original version and source, outside model chat', () => {
  const branch = seed().branches[1],
    source = branch.messages[1]
  const c = {
    id: uid(),
    version: source.version,
    message: source.id,
    mode: 'Lean',
    claim: 'test',
    pending: true,
  }
  branch.checks = [c]
  const request = requestFor(branch, c)
  assert.deepEqual(
    request.context.map((m) => m.id),
    [source.id],
  )
  assert.equal(request.spec.id, source.version)
  const result = { model: 'test', output: 'example', audit: { ok: false, detail: 'unverified' } }
  const finished = applyOutcome(branch, c.id, { result, status: 'done' })
  assert.deepEqual(finished.messages, branch.messages)
  assert.equal(finished.checks[0].audit.ok, false)
  assert.equal(finished.checks[0].pending, false)
})
test('long Unicode context drops oldest complete messages', () => {
  const branch = seed().branches[1]
  branch.messages[0].body = '长'.repeat(80000)
  const request = requestFor(branch, branch.messages.at(-1))
  assert.deepEqual(
    request.context.map((m) => m.id),
    branch.messages.slice(1, -1).map((m) => m.id),
  )
})
