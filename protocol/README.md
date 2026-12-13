# PL-autoresearch exchange protocol v1

A bundle describes one landscape at one revision inside a researcher's workspace. Use it to exchange a snapshot between a private importer, a runner and a research application. The public repository contains schemas and synthetic examples. A bundle is private by default.

## Run locally

From the repository root with Node 22 and npm:

```sh
npm --prefix protocol ci
npm --prefix protocol test
npm --prefix protocol run validate
node protocol/validation/validate.mjs /absolute/path/to/bundle.json
```

The third command validates the [synthetic example](examples/landscape.json). The fourth validates your file. After installation both run offline, read one JSON document and return a nonzero exit code on failure. No files are uploaded. The example's artifact digest is the SHA-256 of the three ASCII bytes `abc`.

Start at [bundle.schema.json](schemas/bundle.schema.json). The schemas use JSON Schema 2020-12. Register all files under [schemas](schemas/) locally by their `$id` before resolving references. The identifiers are names, with no dependency on a schema server. The [validator](validation/validate.mjs) additionally checks cross-record references, cycles, event order and other relationships. A valid document can still contain sensitive text, a false claim or an invalid consent reference.

## What the records mean

| Scope | Records | Contract |
|---|---|---|
| Research map | workspace, landscape, paper, lineage, matrix, idea | [Identity, views and revisions](specs/workspace.md) |
| Execution | runner, task, run, event | [Dispatch, retries and progress](specs/runner.md) |
| Research evidence | exploration, artifact, verification | [Outcomes and evidence](specs/research-lifecycle.md) |
| Human input | intervention, review | [Replay and consent](specs/trajectory.md) |

Every collection is required. Send an empty array when there are no records. The bundle is self-contained for IDs. Referenced binary content, permission records and credential material stay outside the bundle. An isolated module can validate a single record against its schema. Only a validated bundle provides the cross-record checks.

## Version boundaries

The reader accepts the exact version in [VERSION](VERSION). Schemas reject undeclared fields. Preserve the original input when a version is unknown. See [migration rules](migrations/README.md). Existing Studio job protocol 2, local evaluation files and DIT JSON have their own formats. The v1 reader does not rewrite or automatically import any of them.
