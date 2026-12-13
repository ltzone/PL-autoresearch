import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

test('worker staging isolates repository data and accepts only selected shared texts', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'forma-release-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const script = fileURLToPath(new URL('../../infra/deploy-agent.sh', import.meta.url))
  const release = join(dir, 'shared papers')
  await mkdir(release)
  await writeFile(join(release, 'sample paper.txt'), 'synthetic')
  await writeFile(join(release, '.hidden.txt'), 'hidden')
  await writeFile(join(release, 'note.md'), 'note')
  await symlink('note.md', join(release, 'link.txt'))
  await writeFile(
    join(dir, 'gcloud'),
    `#!/bin/sh
set -eu
if [ "$2" = deploy ]; then
  cd "$5"
  test -f service.mjs && test -f package-lock.json || exit 1
  find papers -type f | sort
fi
`,
    { mode: 0o700 },
  )
  const stage = (...args) =>
    spawnSync('/bin/sh', [script, ...args], {
      cwd: dir,
      encoding: 'utf8',
      env: { PATH: dir + ':/bin:/usr/bin' },
    })
  const empty = stage()
  assert.equal(empty.status, 0, empty.stderr)
  assert.equal(empty.stdout, 'papers/.keep\n')
  const shared = stage('--shared-papers', release)
  assert.equal(shared.status, 0, shared.stderr)
  assert.equal(shared.stdout, 'papers/.keep\npapers/sample paper.txt\n')
  const repo = fileURLToPath(new URL('../../../', import.meta.url))
  assert.equal(stage('--shared-papers', repo).status, 2)
})
