// Limit each Codex process to one model and the Responses endpoint. The CLI
// receives a disposable loopback credential instead of the group secret.
import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

export async function gateway(settings, signal) {
  const token = randomBytes(32).toString('hex')
  let requests = 0
  const server = createServer(async (req, res) => {
    if (
      req.url !== '/v1/responses' ||
      req.method !== 'POST' ||
      req.headers.authorization !== 'Bearer ' + token
    )
      return res.writeHead(403).end()
    if (++requests > 20) return res.writeHead(400).end()
    const cut = new AbortController()
    res.on('close', () => cut.abort())
    try {
      let data = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        data += chunk
        if (data.length > 5000000) throw Error()
      }
      const body = JSON.parse(data)
      if (body.model !== settings.model || !body.stream) throw Error()
      body.store = false
      const result = await fetch(settings.base + '/responses', {
        method: 'POST',
        redirect: 'error',
        headers: { authorization: 'Bearer ' + settings.key, 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.any([signal, cut.signal, AbortSignal.timeout(390000)]),
      })
      if (!result.ok) {
        console.error(JSON.stringify({ phase: 'provider', code: String(result.status) }))
        res.writeHead(result.status).end('{}')
        return
      }
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' })
      await pipeline(Readable.fromWeb(result.body), res)
    } catch {
      if (!cut.signal.aborted && !signal.aborted)
        console.error(JSON.stringify({ phase: 'provider', code: 'stream-error' }))
      if (!res.headersSent) res.writeHead(502)
      res.end()
    }
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const close = () => {
    server.close()
    server.closeAllConnections()
  }
  if (signal.aborted) close()
  else signal.addEventListener('abort', close, { once: true })
  return { base: 'http://127.0.0.1:' + server.address()?.port + '/v1', token }
}
