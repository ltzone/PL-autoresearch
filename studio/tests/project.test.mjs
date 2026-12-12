import test from 'node:test'
import assert from 'node:assert/strict'
import { createProject, readSpec, parseOpening, projectPrompt } from '../src/project.ts'
import { latest, exportBranch } from '../src/model.ts'

test('a project without a spec starts one thread with the original goal', () => {
  const branch = createProject({ title: 'DIT', goal: '保留合并的确定性。' }, true)
  assert.equal(latest(branch).blocks.length, 1)
  assert.equal(branch.messages.length, 1)
  assert.equal(branch.messages[0].version, latest(branch).id)
  assert.equal(branch.messages[0].body, '保留合并的确定性。')
  assert.equal(branch.messages[0].role, 'Expert')
  assert(!JSON.stringify(exportBranch(branch)).includes(projectPrompt(true)))
})

test('the submitted spec is preserved including line breaks and Unicode', async () => {
  const text = 'Γ ⊢ v : A & B\r\n\n'
  const file = await readSpec(new File([text], 'spec.MD'))
  const branch = createProject({ title: 'Merge', goal: 'Test', file }, false)
  assert.equal(latest(branch).blocks[1].text, text)
  assert.equal(latest(branch).blocks[1].name, 'spec.MD')
  assert.equal(branch.messages[0].body, 'Test')
})

test('invalid documents cannot silently enter a project', async () => {
  for (const content of ['  ', new Uint8Array([0xff]), '\0binary', 'z'.repeat(96 * 1024 + 1)]) {
    await assert.rejects(readSpec(new File([content], 'spec.txt')))
  }
  await assert.rejects(readSpec(new File(['abc'], 'doc.zip')))
})

test('the overview and the example are distinct from the discussion', () => {
  const first = parseOpening('Summary\r\n---\r\nExample\n---\nWhich interpretation?', false)
  assert.deepEqual(
    first.blocks.map((x) => x.text),
    ['Summary', 'Example'],
  )
  assert.equal(first.reply, 'Which interpretation?')
  assert.deepEqual(parseOpening('An unstructured answer', true), {
    blocks: [],
    reply: 'An unstructured answer',
  })
})

test('the generated brief preserves v1 and never replaces edits made during initialization', async () => {
  const { applyOpening } = await import('../src/project.ts')
  const branch = createProject(
    { title: 'Merge', goal: 'Coherence', file: { name: 'spec.md', text: 'A & B' } },
    false,
  )
  const input = structuredClone(branch.versions[0])
  const answer = 'Overview\n---\nExample\n---\nQuestion?'
  const init = applyOpening(branch, answer, false)
  assert.deepEqual(init.versions[0], input)
  assert.deepEqual(
    init.versions[1].blocks.map((x) => x.text),
    ['Coherence', 'Overview', 'Example', 'A & B'],
  )
  assert.equal(init.body, 'Question?')
  assert.equal(init.version, init.versions[1].id)
  branch.versions.push({ ...input, id: 'edited' })
  const late = applyOpening(branch, answer, false)
  assert.equal(late.version, input.id)
  assert.equal(late.body, answer)
  assert.equal(late.versions.at(-1).id, 'edited')
})

test('model initialization is isolated, retryable and only applied once', async () => {
  const { requestFor, applyOutcome } = await import('../src/runs.ts')
  const b = createProject(
    { title: 'Merge', goal: 'Coherence', file: { name: 'spec.md', text: 'A & B' } },
    false,
  )
  const first = b.messages[0]
  Object.assign(first, { pending: true, opening: 'en' })
  const request = requestFor(b, first)
  assert.equal(request.spec.blocks[1].text, 'A & B')
  assert.equal(request.spec.blocks[0].text, 'Coherence')
  assert.deepEqual(request.context, [])
  assert.equal(request.question, projectPrompt(false))
  assert.equal(request.mode, 'theory')
  const failed = applyOutcome(b, first.id, { status: 'failed', reason: 'Timeout' })
  assert.equal(failed.messages.length, 1)
  assert.equal(failed.messages[0].failure, 'Timeout')
  assert.deepEqual(failed.versions, b.versions)
  Object.assign(failed.messages[0], { pending: true, runId: 'retry' })
  assert.equal(requestFor(failed, failed.messages[0]).id, 'retry')
  const success = {
    status: 'done',
    result: { output: 'Overview\n---\nExample\n---\nLeft or right?', model: 'test' },
  }
  const finished = applyOutcome(failed, first.id, success)
  assert.equal(finished.messages.length, 2)
  assert.equal(finished.messages[0].body, 'Coherence')
  assert.equal(finished.messages[1].body, 'Left or right?')
  assert.equal(finished.messages[1].version, finished.versions[1].id)
  assert.equal(finished.messages[1].replyTo, first.id)
  assert.equal(finished.versions[1].blocks[1].text, 'Overview')
  assert.equal(applyOutcome(finished, first.id, success), finished)
})
