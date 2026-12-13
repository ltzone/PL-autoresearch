import test from 'node:test'
import assert from 'node:assert/strict'
import { supervised } from './codex.mjs'

const run = (code, ms, shouldStop = async () => false) =>
  supervised(
    {
      bin: process.execPath,
      args: ['-e', code],
      input: 'example',
    },
    { deadline: Date.now() + ms, shouldStop, pollMs: 30 },
  )

test('watchdog returns only structured answers and fails closed', async () => {
  assert.deepEqual(await run('console.log(JSON.stringify({ok:true}))', 3000), {
    answer: { ok: true },
  })
  assert.deepEqual(await run('console.log("bad")', 3000), { reason: 'failed' })
  assert.deepEqual(await run('process.exit(1)', 3000), { reason: 'failed' })
})
test(
  'watchdog kills an active process group even if stop polling hangs',
  { timeout: 5000 },
  async () => {
    const start = Date.now()
    const result = await run(
      `
    require('node:child_process').spawn(process.execPath,['-e','setTimeout(()=>{},10000)'],{stdio:'inherit'})
    setTimeout(()=>{},10000)
  `,
      500,
      () => new Promise(() => {}),
    )
    assert.equal(result.reason, 'timeout')
    assert.ok(Date.now() - start >= 450)
  },
)
test(
  'manual stop interrupts an in-flight child before deadline',
  { timeout: 4000 },
  async () => {
    const result = await run('setTimeout(()=>{},10000)', 9000, async () => true)
    assert.equal(result.reason, 'stop')
  },
)
