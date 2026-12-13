# PL-autoresearch

A public monorepo for human–AI collaboration and autonomous programming languages research. Disjoint intersection types (DIT) are the initial case study. Our research asks whether agents can propose and evaluate language designs, when expert intervention helps, and how well skills transfer to new problems.

## Start here

| Module | What lives here | Entry point |
|---|---|---|
| [Protocol](protocol/README.md) | Versioned research exchange schemas, synthetic example, offline validator | `npm --prefix protocol ci && npm --prefix protocol run validate` |
| [Landscape](forma/landscape/README.md) | GitHub-backed research map, queue and [local T3 runner](forma/runner/README.md) | [Open Landscape](https://forma-landscape-829644256951.asia-east2.run.app/) |
| [Forma](forma/README.md) | Studio, API, Codex agent, Lean worker and release tooling | `cd forma/studio && npm ci && npm run dev` |
| [Autoresearch](autoresearch/README.md) | Research stages, workflow boundaries and local utilities | [Exploration template](explorations/_template/) |
| [Benchmark](benchmark/README.md) | Local review dashboard, replay collection and tests | `node benchmark/dashboard/server.mjs` |

Use Node 22.20 or later. Run commands from the repository root unless a guide says otherwise. See the [roadmap](ROADMAP.md) for delivered and planned work, and [AGENTS.md](AGENTS.md) for experiment rules.

## Public code, private workspaces

Publish the protocols, reusable workflows, tools and reviewed examples here. Keep individual researchers' libraries, private ideas, identities, transcripts, proofs and raw review data in their own storage outside this public checkout. Use synthetic fixtures for tests. Check permission and review contents before publishing any derivative.

The existing DIT pilot still uses `literature/`, `explorations/`, `research/`, `seeds/` and `skills/`. The public literature baselines live in [templates](templates/literature/). Populated pilot files remain local. Landscape uses a private GitHub snapshot. Review pending data files separately from code changes. Ignored directories are only a safeguard against accidental staging. They cannot protect tracked files. Studio builds and protocol tests do not require the pilot data.

## Local checks

```sh
npm --prefix protocol ci
npm --prefix protocol test
npm --prefix protocol run validate
node --test forma/shared/*.test.mjs forma/runner/*.test.mjs
npm --prefix forma/landscape ci
npm --prefix forma/landscape run build
npm --prefix forma/studio ci
npm --prefix forma/studio test
npm --prefix forma/studio run build
node --test benchmark/dashboard/benchmark.test.mjs
```

[Studio](forma/studio/README.md) includes browser checks. [Cloud operations](forma/CLOUD.md) describes separate deployment sources. Never deploy the repository root or the local evaluation server.
