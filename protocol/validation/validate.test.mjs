import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validate } from './validate.mjs'

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const sample = () => JSON.parse(read('examples/landscape.json'))

test('the current release accepts a retry, an open question and an unplaced idea', () => {
  const bundle = sample()
  assert.equal(bundle.protocol_version, read('VERSION').trim())
  assert.equal(bundle.protocol_version, JSON.parse(read('package.json')).version)
  validate(bundle)
  const survey = sample()
  for (const [key, records] of Object.entries(survey)) {
    if (Array.isArray(records)) survey[key] = []
  }
  validate(survey)
})

test('placements are scoped to a matrix and papers may occupy multiple cells', () => {
  const b = sample()
  const m = structuredClone(b.matrices[0])
  m.id = 'second'
  m.cells.pop()
  b.matrices.push(m)
  b.ideas[0].placements.push({ matrix_id: m.id, cell_id: 'c1', status: 'proposed' })
  validate(b)
  b.ideas[0].placements[1].cell_id = 'c2'
  assert.throws(() => validate(b), /cells: missing/)
})

test('passing a Lean audit needs a proof, target, toolchain and axiom list', () => {
  const b = sample()
  const v = b.verifications[0]
  v.method = 'lean_axiom_audit'
  assert.throws(() => validate(b), /required/)
  Object.assign(v, { theorem: 'Toy.result', toolchain: 'toy', axioms: [] })
  assert.throws(() => validate(b), /expected proof/)
  b.artifacts[0].kind = 'proof'
  validate(b)
  delete v.axioms
  assert.throws(() => validate(b), /axioms/)
})

const invalid = [
  ['unsupported version', (b) => (b.protocol_version = '2.0.0'), /constant/],
  ['undeclared drafts', (b) => (b.events[0].drafts = []), /additional properties/],
  ['consent reference missing', (b) => (b.workspace.access = 'research_opt_in'), /consent_ref/],
  ['duplicate IDs', (b) => b.ideas.push(b.ideas[0]), /duplicate/],
  ['dangling paper', (b) => b.matrices[0].cells[0].paper_ids.push('missing'), /papers: missing/],
  ['duplicate coordinates', (b) => (b.matrices[0].cells[1].column_id = 'records'), /coordinates/],
  [
    'cyclic lineage',
    (b) => b.lineage.push({ ...b.lineage[0], id: 'e2', paper_id: 'p1', parent_paper_id: 'p2' }),
    /cycle/,
  ],
  ['cyclic branch', (b) => (b.explorations[0].parent_ids = ['r1']), /cycle/],
  ['wrong runner', (b) => (b.runners[0].capabilities = ['ideate']), /capability/],
  ['missing end time', (b) => delete b.runs[1].ended_at, /ended_at/],
  ['duplicate event sequence', (b) => (b.events[2].sequence = 1), /order/],
  ['outcome used as a checkpoint', (b) => (b.interventions[0].checkpoint_id = 'e3'), /checkpoint/],
  ['mistimed guidance', (b) => (b.interventions[0].at = b.runs[0].started_at), /before checkpoint/],
  ['malformed digest', (b) => (b.artifacts[0].sha256 = 'missing'), /pattern/],
  [
    'review of unknown exploration',
    (b) => (b.reviews[0].exploration_id = 'missing'),
    /explorations/,
  ],
]
for (const [label, mutate, pattern] of invalid) {
  test('rejects ' + label, () => {
    const b = sample()
    mutate(b)
    assert.throws(() => validate(b), pattern)
  })
}

test('legacy row:column identifiers survive a snapshot without remapping', () => {
  const b = sample()
  const cell = b.matrices[0].cells[0]
  cell.id = cell.row_id + ':' + cell.column_id
  b.ideas[0].placements[0].cell_id = cell.id
  validate(b)
})

test('a task can reference an earlier revision but never a future one', () => {
  const b = sample()
  b.tasks[0].input_revision = b.landscape.revision + 1
  assert.throws(() => validate(b), /future revision/)
})
