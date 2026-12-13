import { fork } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export const model = process.env.FORMA_MODEL || 'gpt-6.3-astra'
const schema = fileURLToPath(new URL('./round.schema.json', import.meta.url))
export function codexRound(cwd, input, options) {
  return supervised(
    {
      bin: 'codex',
      args: [
        'exec',
        '--ephemeral',
        '--ignore-user-config',
        '--sandbox',
        'read-only',
        '--output-schema',
        schema,
        '-m',
        model,
        '--color',
        'never',
        '-',
      ],
      cwd,
      input,
    },
    options,
  )
}

export function supervised(command, { deadline, shouldStop, pollMs = 10000 }) {
  return new Promise((resolve, reject) => {
    const guard = fork(new URL('./watchdog.mjs', import.meta.url), [], {
      execArgv: [],
    })
    let busy = false
    const poll = setInterval(async () => {
      if (busy) return
      busy = true
      try {
        if ((await shouldStop()) && guard.connected) guard.send('stop')
      } catch {
        // Losing contact cannot extend the local timer.
      } finally {
        busy = false
      }
    }, pollMs)
    guard.once('error', reject)
    guard.once('message', resolve)
    guard.once('exit', () => {
      clearInterval(poll)
      resolve({ reason: 'failed' })
    })
    guard.send({ ...command, deadline })
  })
}
