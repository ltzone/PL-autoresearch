# Migration policy

Keep the source snapshot immutable. Read the declared version, convert into a new destination, verify IDs, digests and counts, and validate the result before switching readers. Retain a private map from source IDs to destination IDs, plus a report of omitted or unresolved data. Reimporting an unchanged snapshot should preserve IDs and avoid duplicate events.

v1.0.0 is the first exchange format. Existing DIT records, Studio jobs, benchmark cases and skill snapshots predate it. No automatic migration runs during installation, testing or Studio startup. A future converter needs fixtures for both successful and rejected inputs.

## DIT pilot import

Run `python3 scripts/audit_literature.py /private/workspace/landscapes/dit/literature` and then `node protocol/import/dit.mjs /private/workspace`. The workspace contains workspace.json and a landscapes/dit directory with the legacy literature archive, source-manifest.json (relative archive paths mapped to SHA-256) and lineage.json (an array, possibly empty). Use a trusted local archive. Review any lineage claims separately. Imported cell assignments are proposals.

The converter writes bundle.json once, accepts byte-identical repeats and refuses a different destination. Retain the original archive, including fields outside v1. A later revision needs an explicit migration. The source timestamp determines the reproducible initial export time.
