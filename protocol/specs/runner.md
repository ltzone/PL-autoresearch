# Runner and task contract

This defines exchange semantics for adapters. Transport, credentials and live dispatch belong to the future runner implementation.

1. A runner advertises a stable ID, adapter and supported task kinds. Resolve its owner from the authenticated registration. A task names a kind, instruction and optional budget. An exploration task points to an exploration. A survey can start before any idea exists.
2. The dispatcher queues a task. A claim creates a run ID. Repeating a claim with the same dispatch key must return the same run. A new attempt after an interruption gets a new run ID under the original task. An adapter must reject a kind it cannot execute.
3. A run starts in `running`. It can alternate between `running` and `waiting`. Terminal states are `completed`, `failed`, `interrupted` and `cancelled`. Record both endpoints for a terminal run. A lost connection alone does not prove termination. Reconcile before retrying.
4. Publish events with a stable ID and strictly increasing positive sequence within each run. Retransmission of identical events is idempotent. Conflicting reuse of an ID or sequence is an error. Deduplicate before export. Report user-visible milestones, questions, checkpoints and results.
5. Store the input landscape revision in `task.input_revision` and retain the original dispatch snapshot privately. A later revision cannot silently change the original question. Preserve harness and model provenance where known. Use the latest accepted task state for the queue and retain every run for audit.

A bundle represents the resulting state. The validator checks the snapshot, not past transitions, claims, timeouts or device identity.
