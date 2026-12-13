# PL-autoresearch roadmap

Forma, the research workflows and evaluation tools share this public repository. Each researcher controls their data and decides which results to contribute.

## P0 · Public protocol and module boundaries

- [x] Establish [Protocol](protocol/README.md), [Forma](forma/README.md), [Autoresearch](autoresearch/README.md) and [Benchmark](benchmark/README.md) as separate modules.
- [x] Define v1 exchange schemas, a synthetic landscape and offline checks for identity, provenance, research evidence and human intervention.
- [x] Keep the evaluation dashboard local. Preserve its existing entry point and experiment file formats.

## P1 · Independent Studio build

- [x] Move the frontend, API, agent, Lean worker and release tools under Forma. Preserve cloud service names, browser storage keys and existing job formats.
- [x] Remove implicit corpus packaging. Default to no papers and allow an explicit, separately reviewed release corpus.
- [x] Exercise Studio, release staging, benchmark and protocol checks without live cloud writes.

## P2 · GitHub-first private pilot

- [x] P2.1 Preserve source texts, paper catalog, matrix, curated ideas, screening history and checksums in a private repository. Keep empty baselines under [templates](templates/literature/).
- [x] P2.2 Import the DIT catalog reproducibly. Preserve source IDs, check memberships and record evidence separately for proposed and confirmed links.
- [x] P2.3 Add an owner-only GitHub Contents adapter, versioned activity and optimistic updates. Keep the catalog independent of task writes.

## P3 · Landscape and execution

- [x] P3.1 Host the static [Landscape](forma/landscape/README.md) client independently on Google Cloud Run. Connect to private repositories directly from the browser.
- [x] P3.2 Browse ideas, papers, lineage and matrix cells. Queue manual E1 screening requests, inspect recent activity and review results in Inbox.
- [x] P3.3 Connect a [Mac T3 runner](forma/runner/README.md) and verify one isolated synthetic round trip. Exercise interruption, retry, duplicate claims and expert guidance with offline tests.
- [x] Add opt-in continuous E1 screening on one idea in a visible T3 thread with a shared time budget, saved round reports and turn-specific interruption.
- [ ] P3.4 Select the first real E1 batch with an explicit budget. Evaluate report quality and produce complete, versioned exploration artifacts.

Later work includes editable matrices and survey workflows, multi-user registration, external collectors and consent-based benchmark export. The existing Studio cloud pilot retains its separate data model.
