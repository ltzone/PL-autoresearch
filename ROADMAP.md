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

## P2 · Private DIT workspace (proposed)

Decide which files belong in private Git, private object storage or the public project. Inventory tracked changes and untracked assets separately. Preserve the full paper index, source text, matrix, idea bank, screening history and previous corrections. Keep reusable audit utilities public with synthetic test cases. Maintain the existing audit logs and frozen skills.

Build a read-only importer first. Preserve IDs, map matrix coordinates to stable cells and distinguish literature coverage from research outcomes. Compare counts, links and file digests with the original. Confirm repeated imports yield the same result before any cutover. Keep originals until the owner reviews the migration.

## P3 · Landscape and local execution (proposed)

Start with one private DIT workspace. Read its v1 snapshot in Landscape. Select an idea, queue an E1 task, claim it on the Mac mini, record progress and return a result for review. Exercise interruption, retry, human guidance and duplicate delivery. Verify that another account cannot access the workspace or claim its tasks.

Add editable matrices, literature lineage, survey workflows and external collectors incrementally. Only explicitly authorized records can enter evaluation. Live runner integration, new hosting and old data migration are separate deliverables.
