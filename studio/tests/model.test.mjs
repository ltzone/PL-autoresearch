import test from 'node:test'
import assert from 'node:assert/strict'
import { seed, latest, fork, appendSpec, reviewPacket, exportBranch } from '../src/model.ts'
test('a fork cannot see future edits or messages', () => {
  const b = seed().branches[1]
  const m = b.messages[1]
  const child = fork(b, 'fork', m.version, m.id)
  assert.equal(child.versions.length, 1)
  assert.equal(child.messages.length, 2)
  latest(child).title = 'new'
  assert.notEqual(latest(b).title, 'new')
  assert.throws(() => fork(b, 'bad', 'missing'))
})
test('requests pin the exact version and branch export omits unsent text', () => {
  const b = seed().branches[1]
  b.drafts.theory.text = 'never include this'
  const source = b.messages.at(-1)
  const check = { id: '1', message: source.id, version: source.version, claim: 'test', mode: 'Lean' }
  const changed = appendSpec(b, { ...latest(b), title: 'new title' })
  const packet = reviewPacket(changed, check)
  assert.equal(packet.specification.title, 'Recursive opening')
  assert.equal(packet.source.id, source.id)
  assert.notEqual(latest(changed).id, check.version)
  assert(!JSON.stringify(exportBranch(changed)).includes('never include this'))
})
