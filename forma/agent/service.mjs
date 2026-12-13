import { createServer } from 'node:http'
import { execute } from './harness.mjs'
const settings = JSON.parse(process.env.PROVIDER)
const api = process.env.API_URL
createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/turn') {
    res.writeHead(404).end()
    return
  }
  res.setHeader('content-type', 'application/json')
  res.setHeader('cache-control', 'private, no-store')
  const abort = new AbortController()
  res.on('close', () => abort.abort())
  try {
    let body = ''
    req.setEncoding('utf8')
    for await (const chunk of req) {
      body += chunk
      if (body.length > 1500000) throw Error()
    }
    const { path, ticket, job, previous, fork } = JSON.parse(body)
    const control = async (progress) => {
      const r = await fetch(api + '/bridge', {
        method: 'POST',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, ticket, progress }),
        signal: AbortSignal.timeout(7000),
      })
      if (!r.ok) throw Error()
      return r.json()
    }
    const result = await execute({
      settings,
      job,
      previous,
      fork,
      control,
      signal: AbortSignal.any([abort.signal, AbortSignal.timeout(780000)]),
    })
    res.end(JSON.stringify(result))
  } catch (e) {
    console.error(
      JSON.stringify({
        phase: 'turn',
        code: /^(RPC -?\d+|Turn failed|Codex exited)$/.test(e.message) ? e.message : 'worker-error',
      }),
    )
    res.writeHead(500).end('{}')
  }
}).listen(process.env.PORT || 8080, '0.0.0.0')
