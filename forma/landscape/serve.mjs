import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'

const types = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  ttf: 'font/ttf',
  woff: 'font/woff',
  woff2: 'font/woff2',
}
const headers = {
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src data:; font-src 'self'; connect-src 'self' https://api.github.com; frame-ancestors 'none'; form-action 'none'; base-uri 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-Robots-Tag': 'noindex, nofollow',
}
const server = createServer((req, res) => {
  const name = req.url.split('?')[0]
  const path = name === '/' ? '/index.html' : name
  if (
    ['HEAD', 'GET'].includes(req.method) &&
    (path === '/index.html' || /^\/assets\/[\w-]+\.(js|css|woff2?|ttf)$/.test(path))
  ) {
    try {
      const file = readFileSync(new URL('./dist' + path, import.meta.url))
      res.writeHead(200, {
        ...headers,
        'Content-Type': types[path.split('.').at(-1)],
        'Cache-Control': path === '/index.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
      })
      res.end(file)
      return
    } catch {}
  }
  res.writeHead(404, headers)
  res.end('Not found')
})
server.listen(Number(process.env.PORT || 4173), process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1', () =>
  console.log('Landscape on port ' + server.address().port),
)
