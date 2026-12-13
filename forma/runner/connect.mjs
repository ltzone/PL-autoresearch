// Register a loopback OAuth client. Only the browser sees the T3 consent screen.
import { createServer } from 'node:http'
import { randomBytes, createHash } from 'node:crypto'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { grant, localOrigin, savePrivate } from './local.mjs'

const origin = localOrigin()
const resource = origin + '/mcp'
const nonce = () => randomBytes(32).toString('base64url')
const verifier = nonce(),
  state = nonce()
async function post(path, body) {
  const reply = await fetch(origin + path, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    headers:
      body instanceof URLSearchParams
        ? {}
        : { 'content-type': 'application/json' },
    body,
  })
  if (!reply.ok)
    throw Error('T3 OAuth ' + path + ' failed (' + reply.status + ')')
  return reply.json()
}
const callback = createServer()
callback.listen(0, '127.0.0.1')
await once(callback, 'listening')
const redirect_uri = 'http://127.0.0.1:' + callback.address().port + '/callback'
const scope = 'orchestration:read orchestration:operate'
try {
  const { client_id } = await post(
    '/oauth/mcp/register',
    JSON.stringify({
      client_name: 'Forma research runner',
      redirect_uris: [redirect_uri],
      grant_types: ['authorization_code'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
      scope,
    }),
  )
  const params = new URLSearchParams({
    client_id,
    redirect_uri,
    scope,
    state,
    resource,
    response_type: 'code',
    code_challenge_method: 'S256',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
  })
  const url = origin + '/oauth/mcp/authorize?' + params
  const consent = new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(Error('T3 consent timed out. Run connect.mjs again.')),
      900000,
    )
    callback.on('request', async (req, res) => {
      const u = new URL(req.url, redirect_uri)
      if (
        req.method !== 'GET' ||
        u.pathname !== '/callback' ||
        u.searchParams.get('state') !== state ||
        (u.searchParams.has('iss') && u.searchParams.get('iss') !== origin)
      ) {
        res.writeHead(400).end()
        return
      }
      clearTimeout(timer)
      const code = u.searchParams.get('code')
      res.setHeader('Content-Type', 'text/plain; charset=utf-8')
      res.setHeader('Cache-Control', 'no-store')
      try {
        if (!code) throw Error('T3 sign-in declined.')
        const token = await post(
          '/oauth/mcp/token',
          new URLSearchParams({
            grant_type: 'authorization_code',
            client_id,
            redirect_uri,
            code,
            code_verifier: verifier,
            resource,
          }),
        )
        if (!token.access_token) throw Error('No T3 grant returned.')
        savePrivate(grant, {
          origin,
          accessToken: token.access_token,
          expires: token.expires_in
            ? Date.now() + token.expires_in * 1000
            : null,
        })
        res.end('Forma connected to T3. You can close this tab.')
        resolve()
      } catch (e) {
        res.writeHead(400).end('Forma could not connect. See the local runner.')
        reject(e)
      }
    })
  })
  if (process.platform === 'darwin' && !process.argv.includes('--no-open'))
    spawn('/usr/bin/open', [url], { stdio: 'ignore' })
  else console.log('Open in a browser on the runner host:', url)
  console.log('Waiting for T3 consent on this machine.')
  await consent
  console.log('Saved local Forma grant.')
} finally {
  callback.close()
}
