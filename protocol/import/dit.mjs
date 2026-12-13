import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validate } from '../validation/validate.mjs'

export function convert(workspace, index, matrix, bank, lineage = []) {
  const papers = index.papers.map((p) => ({
    id: p.id,
    title: p.title,
    authors: p.authors,
    year: p.year,
    url: p.source_url,
    citation: p.venue_full,
    summary: p.key_mechanisms.join('\n') || p.title,
  }))
  const cells = Object.entries(matrix.cells).map(([id, c]) => {
    const [row_id, column_id] = id.split(':')
    return {
      id,
      row_id,
      column_id,
      paper_ids: c.papers,
      summary: c.summary || c.note || undefined,
      obstacles: c.known_obstructions,
    }
  })
  const ideas = bank.ideas.map((i) => ({
    id: i.id,
    title: i.title,
    question: i.research_question,
    source: 'import',
    paper_ids: i.anchor_papers,
    priority: i.tier,
    generator: i.generator,
    example: i.motivating_example,
    tension: i.core_tension,
    litmus_test: i.litmus_test,
    recommended_stage: i.recommended_stage,
    placements: [
      { matrix_id: 'semantics', cell_id: i.matrix_cell, status: 'proposed' },
    ],
  }))
  const snapshot = {
    protocol_version: '1.0.0',
    workspace,
    landscape: { id: 'dit', name: 'Disjoint Intersection Types', revision: 1 },
    exported_at: [index, matrix, bank]
      .map((d) => d.updated_at)
      .sort()
      .at(-1),
    papers,
    lineage,
    matrices: [
      {
        id: 'semantics',
        name: 'Semantics × Features',
        revision: 1,
        rows: matrix.rows,
        columns: matrix.columns,
        cells,
      },
    ],
    ideas,
    explorations: [],
    runners: [],
    tasks: [],
    runs: [],
    events: [],
    interventions: [],
    artifacts: [],
    verifications: [],
    reviews: [],
  }
  validate(snapshot)
  for (const cell of cells) {
    const actual = ideas
      .filter((i) => i.placements[0].cell_id === cell.id)
      .map((i) => i.id)
      .sort()
    const expected = [...matrix.cells[cell.id].candidate_idea_ids].sort()
    if (JSON.stringify(actual) !== JSON.stringify(expected))
      throw Error('Cell membership mismatch')
  }
  return snapshot
}

if (resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) throw Error('Expected a private workspace path')
  const root = resolve(process.argv[2])
  const dir = join(root, 'landscapes/dit')
  const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
  const manifest = read(join(dir, 'source-manifest.json'))
  for (const [name, hash] of Object.entries(manifest)) {
    if (!/^literature\/(?:ideas\/|papers\/)?[\w.-]+$/.test(name))
      throw Error('Invalid source name')
    const data = readFileSync(join(dir, name))
    if (createHash('sha256').update(data).digest('hex') !== hash)
      throw Error('Source digest mismatch')
  }
  function source(file) {
    if (!manifest['literature/' + file]) throw Error('Missing source digest')
    return read(join(dir, 'literature', file))
  }
  const snapshot = convert(
    read(join(root, 'workspace.json')),
    source('index.json'),
    source('feature_matrix.json'),
    source('idea_bank.json'),
    read(join(dir, 'lineage.json')),
  )
  const content = JSON.stringify(snapshot, null, 2) + '\n'
  const file = join(dir, 'bundle.json')
  try {
    writeFileSync(file, content, { flag: 'wx' })
  } catch (err) {
    if (err.code !== 'EEXIST' || readFileSync(file, 'utf8') !== content)
      throw Error(
        'Cannot create snapshot or existing snapshot differs. Preserve the prior revision.',
      )
  }
  console.log(
    snapshot.papers.length,
    'papers,',
    snapshot.ideas.length,
    'ideas,',
    content.length,
    'characters',
  )
}
