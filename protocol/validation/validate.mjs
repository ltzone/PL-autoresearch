// Validate an exchange bundle offline. Never fetch schemas or follow artifact references.
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import Ajv from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'

const dir = new URL('../schemas/', import.meta.url)
const ajv = new Ajv({ strict: true, strictRequired: false })
addFormats(ajv)
for (const file of readdirSync(dir).filter((name) => name.endsWith('.schema.json'))) {
  ajv.addSchema(JSON.parse(readFileSync(new URL(file, dir), 'utf8')), file)
}
const checkShape = ajv.getSchema('bundle.schema.json')

function requireThat(ok, message) {
  if (!ok) throw new Error(message)
}

function index(records, label) {
  const byId = new Map(records.map((record) => [record.id, record]))
  requireThat(records.length === byId.size, label + ': duplicate id')
  return (id) => {
    requireThat(byId.has(id), label + ': missing reference')
    return byId.get(id)
  }
}

function acyclic(parents, label) {
  const active = new Set()
  const seen = new Set()
  function visit(id) {
    if (seen.has(id)) return
    requireThat(!active.has(id), label + ': cycle')
    active.add(id)
    for (const parent of parents.get(id) ?? []) visit(parent)
    active.delete(id)
    seen.add(id)
  }
  for (const id of parents.keys()) visit(id)
}

export function validate(bundle) {
  if (!checkShape(bundle)) throw new Error(ajv.errorsText(checkShape.errors))
  const lookup = {}
  for (const [name, records] of Object.entries(bundle)) {
    if (Array.isArray(records)) lookup[name] = index(records, name)
  }
  const parents = new Map()
  for (const edge of bundle.lineage) {
    lookup.papers(edge.paper_id)
    lookup.papers(edge.parent_paper_id)
    requireThat(edge.paper_id !== edge.parent_paper_id, 'lineage: self reference')
    if (edge.relation === 'primary' && edge.status === 'confirmed') {
      requireThat(!parents.has(edge.paper_id), 'lineage: multiple confirmed parents')
      parents.set(edge.paper_id, [edge.parent_paper_id])
    }
  }
  acyclic(parents, 'lineage')

  const cells = new Map()
  for (const matrix of bundle.matrices) {
    const row = index(matrix.rows, 'rows')
    const column = index(matrix.columns, 'columns')
    cells.set(matrix.id, index(matrix.cells, 'cells'))
    const occupied = new Set()
    for (const cell of matrix.cells) {
      row(cell.row_id)
      column(cell.column_id)
      const key = JSON.stringify([cell.row_id, cell.column_id])
      requireThat(!occupied.has(key), 'matrix: duplicate coordinates')
      occupied.add(key)
      cell.paper_ids.forEach(lookup.papers)
    }
  }
  for (const idea of bundle.ideas) {
    idea.paper_ids.forEach(lookup.papers)
    for (const placement of idea.placements) {
      lookup.matrices(placement.matrix_id)
      cells.get(placement.matrix_id)(placement.cell_id)
    }
  }
  for (const exp of bundle.explorations) {
    if (exp.idea_id) lookup.ideas(exp.idea_id)
    exp.parent_ids.forEach(lookup.explorations)
  }
  acyclic(new Map(bundle.explorations.map((e) => [e.id, e.parent_ids])), 'explorations')
  for (const task of bundle.tasks) {
    requireThat(task.input_revision <= bundle.landscape.revision, 'task: future revision')
    if (task.exploration_id) lookup.explorations(task.exploration_id)
    if (task.matrix_id) lookup.matrices(task.matrix_id)
  }
  for (const run of bundle.runs) {
    const task = lookup.tasks(run.task_id)
    const runner = lookup.runners(run.runner_id)
    requireThat(runner.capabilities.includes(task.kind), 'run: unsupported capability')
    if (run.ended_at) {
      requireThat(Date.parse(run.ended_at) >= Date.parse(run.started_at), 'run: inverted interval')
    }
  }
  const last = new Map()
  for (const event of bundle.events) {
    lookup.runs(event.run_id)
    requireThat(event.sequence > (last.get(event.run_id) ?? 0), 'events: out of order')
    last.set(event.run_id, event.sequence)
    event.artifact_ids?.forEach(lookup.artifacts)
  }
  for (const record of bundle.interventions) {
    const checkpoint = lookup.events(record.checkpoint_id)
    requireThat(checkpoint.kind === 'checkpoint', 'intervention: expected checkpoint')
    requireThat(
      Date.parse(record.at) >= Date.parse(checkpoint.at),
      'intervention: before checkpoint',
    )
    if (record.spec_artifact_id) {
      requireThat(
        lookup.artifacts(record.spec_artifact_id).kind === 'spec',
        'intervention: expected spec',
      )
    }
  }
  for (const artifact of bundle.artifacts) {
    if (artifact.run_id) lookup.runs(artifact.run_id)
  }
  for (const v of bundle.verifications) {
    const artifact = lookup.artifacts(v.artifact_id)
    if (v.method.startsWith('lean_')) requireThat(artifact.kind === 'proof', 'Lean: expected proof')
  }
  for (const review of bundle.reviews) lookup.explorations(review.exploration_id)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const source = process.argv[2] ?? new URL('../examples/landscape.json', import.meta.url)
  try {
    const raw = readFileSync(source, 'utf8')
    let bundle
    try {
      bundle = JSON.parse(raw)
    } catch {
      throw new Error('Malformed JSON')
    }
    validate(bundle)
    console.log('Valid PL-autoresearch bundle v' + bundle.protocol_version)
  } catch (error) {
    console.error(error.code ?? error.message)
    process.exitCode = 1
  }
}
