import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { mkdtempSync, rmSync, statSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

test(
  'loopback consent uses PKCE, checks state, and keeps the grant private',
  { timeout: 6000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'forma-login-'))
    let challenge, callback
    const server = createServer(async (req, res) => {
      let data = ''
      for await (const chunk of req) data += chunk
      res.setHeader('content-type', 'application/json')
      if (req.url === '/oauth/mcp/register') {
        callback = JSON.parse(data).redirect_uris[0]
        res.end(JSON.stringify({ client_id: 'test' }))
      } else {
        assert.equal(req.url, '/oauth/mcp/token')
        const params = new URLSearchParams(data)
        assert.equal(params.get('redirect_uri'), callback)
        assert.equal(
          createHash('sha256')
            .update(params.get('code_verifier'))
            .digest('base64url'),
          challenge,
        )
        res.end(JSON.stringify({ access_token: 'test-only', expires_in: 300 }))
      }
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const child = spawn(
      process.execPath,
      [fileURLToPath(new URL('./connect.mjs', import.meta.url)), '--no-open'],
      { env: { HOME: dir, FORMA_T3_PORT: String(server.address().port) } },
    )
    t.after(() => {
      child.kill()
      server.close()
      rmSync(dir, { recursive: true, force: true })
    })
    const done = once(child, 'close')
    const [prompt] = await once(child.stdout, 'data')
    const url = new URL(prompt.toString().match(/http:\/\/localhost:\S+/)[0])
    challenge = url.searchParams.get('code_challenge')
    assert.equal(url.searchParams.get('redirect_uri'), callback)
    assert.equal((await fetch(callback + '?state=wrong')).status, 400)
    assert.equal(
      (
        await fetch(
          callback + '?state=' + url.searchParams.get('state') + '&code=test',
        )
      ).status,
      200,
    )
    assert.equal((await done)[0], 0)
    const grant = join(dir, '.config/forma-runner/t3.json')
    assert.equal(statSync(grant).mode & 0o777, 0o600)
    assert.equal(JSON.parse(readFileSync(grant)).accessToken, 'test-only')
  },
)
