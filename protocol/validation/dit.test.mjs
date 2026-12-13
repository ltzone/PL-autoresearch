import test from 'node:test'
import assert from 'node:assert/strict'
import { convert } from '../import/dit.mjs'
import { readFileSync } from 'node:fs'
test('legacy DIT conversion preserves both directions and never invents priority review', () => {
  const b = JSON.parse(
    readFileSync(new URL('../examples/landscape.json', import.meta.url)),
  )
  const i = {
    id: 'i1',
    title: 'Sample',
    research_question: 'What holds?',
    anchor_papers: ['p1'],
    matrix_cell: 'r:c',
  }
  const index = {
    papers: [{ id: 'p1', title: 'A', key_mechanisms: [] }],
    updated_at: b.exported_at,
  }
  const cell = {
    papers: ['p1'],
    candidate_idea_ids: ['i1'],
    known_obstructions: [],
  }
  const matrix = {
    rows: [{ id: 'r', label: 'R' }],
    columns: [{ id: 'c', label: 'C' }],
    cells: { 'r:c': cell },
    updated_at: b.exported_at,
  }
  const run = () =>
    convert(b.workspace, index, matrix, {
      ideas: [i],
      updated_at: b.exported_at,
    })
  assert.deepEqual(run(), run())
  assert.equal(run().ideas[0].placements[0].status, 'proposed')
  cell.candidate_idea_ids = []
  assert.throws(run, /membership/)
})
