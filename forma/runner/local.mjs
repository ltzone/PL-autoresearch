import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'

export const home = join(homedir(), '.config', 'forma-runner')
export const grant = join(home, 't3.json')
export function savePrivate(path, data) {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  const tmp = path + '.' + crypto.randomUUID()
  writeFileSync(tmp, JSON.stringify(data), { mode: 0o600, flag: 'wx' })
  renameSync(tmp, path)
}
export function localOrigin() {
  const port = Number(
    process.env.FORMA_T3_PORT ||
      JSON.parse(
        readFileSync(
          join(
            process.env.T3CODE_HOME || join(homedir(), '.t3'),
            'userdata',
            'server-runtime.json',
          ),
          'utf8',
        ),
      ).port,
  )
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw Error('Check FORMA_T3_PORT')
  return 'http://localhost:' + port
}
