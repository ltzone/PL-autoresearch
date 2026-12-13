import { resolve, join } from 'node:path'
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { workspace, check } from '../shared/workspace.mjs'
import { ghRequest, command } from './github.mjs'
import { tick } from './core.mjs'
import { codexRound, model } from './codex.mjs'
import { t3Rounds } from './t3.mjs'
const [repo, folder, landscape = 'dit', runner = 'mac-mini'] =
  process.argv.slice(2)
if (!repo || !folder)
  throw Error(
    'Usage: node runner.mjs OWNER/REPO /path/to/private-project [landscape] [runner-id]',
  )
const root = resolve(folder)
const t3 = (args, input) =>
  command('t3', ['thread', ...args, '--json'], input, root)
const list = () => t3(['list', '--project', root])
const adapter = {
  model,
  t3: t3Rounds(root, landscape, model, process.env.FORMA_PROVIDER || 'codex'),
  // Only previously claimed Codex tasks can resume on the old harness.
  round: (input, options) => codexRound(root, input, options),
  async ready(b, timed = false) {
    const local = JSON.parse(
      readFileSync(join(root, 'landscapes', landscape, 'bundle.json'), 'utf8'),
    )
    check(
      isDeepStrictEqual(b, local),
      'Local catalog does not match the queued revision. Sync the trusted project first.',
    )
    if (!timed) await list()
  },
  start: (title, prompt) =>
    t3(
      [
        'start',
        '--provider',
        process.env.FORMA_PROVIDER || 'codex',
        '--model',
        model,
        '--title',
        title,
        root,
        '-',
      ],
      prompt,
    ),
  send: (id, input) => t3(['send', id, '-'], input),
  async inspect(title, id) {
    const threads = await list()
    const record = threads.find((t) =>
      id ? t.threadId === id : t.title === title,
    )
    if (!record) return null
    const state = await t3(['show', record.threadId, '--messages', '64'])
    check(
      state.thread.projectId === record.projectId &&
        state.thread.threadId === record.threadId,
      'Unexpected T3 project or thread',
    )
    return state
  },
}
const store = workspace(repo, landscape, ghRequest)
try {
  await store.authorize()
  const status = await tick(store, adapter, runner)
  if (status !== 'idle') console.log(new Date().toISOString(), status)
} catch (error) {
  console.error(new Date().toISOString(), error.message)
  process.exitCode = 1
}
