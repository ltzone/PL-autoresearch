// A separate supervisor owns the process group even if the GitHub worker exits.
import { spawn } from 'node:child_process'

process.once('message', ({ bin, args, cwd, input, deadline }) => {
  function finish(result) {
    if (process.connected) process.send(result, () => process.disconnect())
  }
  if (!Number.isFinite(deadline) || deadline <= Date.now())
    return finish({ reason: 'timeout' })

  const child = spawn(bin, args, {
    cwd,
    detached: true,
    stdio: ['pipe', 'pipe', 'ignore'],
  })
  let reason,
    output = ''
  function halt(why) {
    if (reason) return
    reason = why
    if (child.pid) {
      try {
        process.kill(-child.pid, 'SIGKILL')
      } catch (e) {
        if (e.code !== 'ESRCH') child.kill('SIGKILL')
      }
    }
  }
  const stop = () => halt('stop')
  process.once('message', stop)
  process.once('disconnect', stop)
  process.once('SIGTERM', stop)
  process.once('SIGINT', stop)
  const timer = setTimeout(
    () => halt('timeout'),
    Math.max(0, deadline - Date.now()),
  )
  // Also check wall time after sleep / clock jumps.
  const clock = setInterval(() => {
    if (Date.now() >= deadline) halt('timeout')
  }, 500)
  child.stdin.on('error', () => {})
  child.stdin.end(input)
  child.stdout.setEncoding('utf8').on('data', (s) => {
    if (reason) return
    output += s
    if (output.length > 64000) halt('failed')
  })
  child.once('error', () => halt('failed'))
  child.once('close', (code) => {
    clearTimeout(timer)
    clearInterval(clock)
    process.off('disconnect', stop)
    process.off('message', stop)
    if (reason) return finish({ reason })
    if (code !== 0) return finish({ reason: 'failed' })
    try {
      finish({ answer: JSON.parse(output) })
    } catch {
      finish({ reason: 'failed' })
    }
  })
})
