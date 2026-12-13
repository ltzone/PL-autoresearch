# Migration policy

Keep the source snapshot immutable. Read the declared version, convert into a new destination, verify IDs, digests and counts, and validate the result before switching readers. Retain a private map from source IDs to destination IDs, plus a report of omitted or unresolved data. Reimporting an unchanged snapshot should preserve IDs and avoid duplicate events.

v1.0.0 is the first exchange format. Existing DIT records, Studio jobs, benchmark cases and skill snapshots predate it. No automatic migration runs during installation, testing or Studio startup. A future converter needs fixtures for both successful and rejected inputs.
