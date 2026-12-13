import { spawn } from 'node:child_process'
export function command(bin, args, stdin, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, {
      cwd,
      timeout: 45000,
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    let output = ''
    child.stdout.setEncoding('utf8').on('data', (data) => (output += data))
    child.stderr.resume()
    child.once('error', reject)
    child.stdin.on('error', () => {})
    child.stdin.end(stdin)
    child.once('close', (code) => {
      if (code !== 0) return reject(Error(bin + ' failed (' + code + ')'))
      try {
        resolve(JSON.parse(output))
      } catch {
        reject(Error(bin + ' returned invalid JSON'))
      }
    })
  })
}
export function ghRequest(path, body) {
  return command(
    'gh',
    [
      'api',
      '--hostname',
      'github.com',
      path,
      ...(body ? ['--method', 'PUT', '--input', '-'] : []),
    ],
    body ? JSON.stringify(body) : undefined,
  )
}
