import { readFileSync } from 'node:fs'
import { grant, localOrigin } from './local.mjs'
import { check } from '../shared/workspace.mjs'

// T3's Streamable HTTP endpoint can return a JSON response or an SSE stream.
async function receive(response, id) {
  if (!response.headers.get('content-type')?.includes('text/event-stream'))
    return response.json()
  let buffer = ''
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) throw Error('T3 stream ended before reply')
      buffer += value
      const frames = buffer.split(/\r?\n\r?\n/)
      buffer = frames.pop()
      for (const frame of frames) {
        const data = frame
          .split(/\r?\n/)
          .filter((s) => s.startsWith('data:'))
          .map((s) => s.slice(5))
          .join('\n')
        if (!data) continue
        const msg = JSON.parse(data)
        if (msg.id === id) return msg
      }
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
}

export async function connect(end = Date.now(), request = fetch) {
  let auth
  try {
    auth = JSON.parse(readFileSync(grant, 'utf8'))
  } catch {
    throw Error('Authorize Forma with node forma/runner/connect.mjs')
  }
  const origin = localOrigin()
  check(
    auth.origin === origin &&
      auth.accessToken &&
      (!auth.expires || auth.expires > end + 60000),
    'Renew T3 access with node forma/runner/connect.mjs',
  )
  return client(origin + '/mcp', auth.accessToken, request)
}

export async function client(url, token, request = fetch) {
  let next = 0
  const headers = {
    authorization: 'Bearer ' + token,
    accept: 'application/json, text/event-stream',
    'content-type': 'application/json',
  }
  async function rpc(method, params, notify = false) {
    const id = notify ? undefined : ++next
    const reply = await request(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    })
    check(reply.ok, 'T3 MCP ' + method + ' returned ' + reply.status)
    const session = reply.headers.get('mcp-session-id')
    if (session) headers['mcp-session-id'] = session
    if (notify) {
      await reply.body?.cancel()
      return
    }
    const data = await receive(reply, id)
    check(
      data.id === id && !data.error && data.result,
      'T3 MCP ' + method + ' failed',
    )
    return data.result
  }
  const init = await rpc('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'Forma research runner', version: '1.0.0' },
  })
  headers['mcp-protocol-version'] = init.protocolVersion
  await rpc('notifications/initialized', {}, true)
  return {
    async tools() {
      const all = []
      let cursor
      do {
        const page = await rpc('tools/list', { cursor })
        all.push(...page.tools)
        cursor = page.nextCursor
      } while (cursor)
      return all
    },
    async call(name, args) {
      const result = await rpc('tools/call', { name, arguments: args })
      check(!result.isError, 'T3 declined ' + name)
      if (result.structuredContent) return result.structuredContent
      try {
        return JSON.parse(result.content.find((c) => c.type === 'text').text)
      } catch {
        throw Error('No structured output from ' + name)
      }
    },
  }
}
export async function projectFor(api, root) {
  let cursor
  do {
    const page = await api.call('t3_project_list', { cursor })
    const project = page.projects.find(
      (p) => p.workspaceRoot === root && !p.deletedAt && !p.archivedAt,
    )
    if (project) return project.id
    cursor = page.nextCursor
  } while (cursor != null)
  throw Error('Register the private checkout as a local T3 project first.')
}
