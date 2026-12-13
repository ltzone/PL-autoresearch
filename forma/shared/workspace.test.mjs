import test from 'node:test'
import assert from 'node:assert/strict'
import {
  emptyActivity,
  enqueue,
  workspace,
  decide,
  t3WebLink,
} from './workspace.mjs'
import { readFileSync } from 'node:fs'
const b = JSON.parse(
  readFileSync(
    new URL('../../protocol/examples/landscape.json', import.meta.url),
  ),
)
test('only the private owner can open a repository', async () => {
  for (const [id, isPrivate] of [
    [1, false],
    [2, true],
  ]) {
    const w = workspace('me/test', 'toy', async (path) =>
      path === 'user'
        ? { id: 1 }
        : { owner: { id }, private: isPrivate, default_branch: 'main' },
    )
    await assert.rejects(w.catalog(), /own private/)
  }
  assert.throws(() => workspace('me/test', '../test', null))
})
test('optimistic writes preserve Unicode and reject competing claims without changing input', async () => {
  const a = emptyActivity()
  let file = {
    type: 'file',
    sha: 's',
    encoding: 'base64',
    content: btoa(JSON.stringify(a)),
  }
  const w = workspace('me/test', 'toy', async (path, body) => {
    if (!body) return file
    if (body.sha !== file.sha) throw Error('conflict')
    file = { ...file, sha: 'next', content: body.content }
    return { content: file }
  })
  const old = await w.activity()
  await w.write(old, (x) => enqueue(x, b, 'i1', 'λ · 反例', 't1'), 'test')
  await assert.rejects(
    w.write(old, (x) => enqueue(x, b, 'i2', 'another'), 'stale'),
    /conflict/,
  )
  assert.equal(old.value.tasks.length, 0)
  const snapshot = await w.activity()
  assert.equal(snapshot.value.tasks[0].instruction, 'λ · 反例')
})
test('duplicate requests and duplicate active attempts do not create more work', () => {
  const a = emptyActivity()
  const t = enqueue(a, b, 'i1', '', 't')
  assert.equal(enqueue(a, b, 'i1', '', 't'), t)
  assert.throws(() => enqueue(a, b, 'i1', ''), /already queued/)
  decide(a, 't', 'cancel')
  decide(a, 't', 'retry')
  assert.equal(a.tasks.length, 1)
  assert.equal(t.status, 'queued')
})
test('only explicitly bounded minutes and same-idea reports are accepted', () => {
  const a = emptyActivity()
  for (const minutes of [0, -1, null, 1.5, NaN, Infinity, 241, '30']) {
    assert.throws(() => enqueue(a, b, 'i1', '', 'test', { minutes }), /minutes/)
  }
  assert.throws(
    () => enqueue(a, b, 'i1', '', 'test', { minutes: 1, parent: 'missing' }),
    /prior report/,
  )
  assert.equal(a.tasks.length, 0)
  const t = enqueue(a, b, 'i1', '', 'test', { minutes: 240 })
  assert.equal(t.budget_minutes, 240)
})

test('T3 links resolve only to the recorded thread on the T3 web app', () => {
  const threadId = 'mcp:launch:example'
  const url = 'https://app.t3.codes/threads/demo/mcp%3Alaunch%3Aexample'
  for (const link of [
    url,
    't3-thread://v2/demo/' + threadId,
    '[Test](t3-thread://v2/demo/' + threadId + ')',
  ]) {
    assert.equal(t3WebLink({ threadId, link }), url)
  }
  for (const link of [
    null,
    '[Test](https://example.com/threads/demo/' + threadId + ')',
    't3-thread://v2/demo/other',
    url + '/extra',
  ]) {
    assert.equal(t3WebLink({ threadId, link }), null)
  }
})
