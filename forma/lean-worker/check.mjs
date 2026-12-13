import { createServer } from 'node:http'
import { spawnSync } from 'node:child_process'

createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/check') {
    res.writeHead(404).end()
    return
  }
  let input = ''
  req.setEncoding('utf8')
  for await (const chunk of req) {
    input += chunk
    if (input.length > 50000) {
      res.writeHead(413).end()
      return
    }
  }
  res.setHeader('Content-Type', 'application/json')
  const send = (ok, detail) => res.end(JSON.stringify({ ok, detail: detail.slice(0, 5000) }))
  if (
    !/^theorem result\b/m.test(input) ||
    /#|@\[|\b(?:axiom|sorry|admit|unsafe|extern|run_cmd|initialize|builtin_initialize|native_decide|elab|meta|macro|syntax|set_option|opaque|partial|implemented_by|extern|dbg_trace|where_by)\b/.test(
      input,
    ) ||
    [...input.matchAll(/^\s*import\s+(.+)$/gm)].some((m) => !['Std', 'Init'].includes(m[1].trim()))
  )
    return send(
      false,
      'Use standalone Lean with Init or Std and a theorem named result. No holes, custom axioms, metaprogramming or commands.',
    )
  const run = spawnSync('/guard', [], {
    env: { LANG: 'C.UTF-8' },
    timeout: 35000,
    killSignal: 'SIGKILL',
    maxBuffer: 65536,
    encoding: 'utf8',
    input: input + '\n#print axioms result\n',
  })
  if (run.status !== 0)
    return send(
      false,
      run.stdout || 'Checker unavailable or resource limit reached (' + run.status + ')',
    )
  const proof = run.stdout.trim()
  const match = proof.match(/'result' depends on axioms: \[([^\]]*)\]$/)
  const ok =
    proof.endsWith("'result' does not depend on any axioms") ||
    (!!match &&
      match[1].split(',').every((x) => ['Classical.choice', 'propext', 'Quot.sound'].includes(x.trim())))
  send(ok, proof.slice(-3000))
}).listen(Number(process.env.PORT || 8080), '0.0.0.0')
