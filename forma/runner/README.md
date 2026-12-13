# Local research runner

This pilot handles one read-only E1 screening at a time. It requires an owner-controlled private GitHub repository with no untrusted writers, a matching trusted checkout, Node 22.20+, GitHub CLI signed in as the owner and T3 Code running on the same host. Register the private project in T3. Workflows can stay off. The prompt requests read-only research. Enforce permissions in T3.

## Connect

From the public repository root, install the validator with `npm --prefix protocol ci`. Set `PROJECT` to your private checkout's absolute path. Register it once via `t3 project add "$PROJECT"` if necessary. Follow the [workspace layout](../landscape/README.md) and keep the same catalog locally and in GitHub. Verify a local project with `t3 thread list --project "$PROJECT" --json`.

For continuous tasks run `node forma/runner/connect.mjs` once on the host. Approve **Forma research runner** with **Supervised** access on the [T3 consent screen](https://t3.codes/docs/outside-agents). The helper opens the browser on macOS. Use `--no-open` to print the local authorization URL instead. The loopback callback expires in 15 minutes. If needed, set FORMA_T3_PORT to the local T3 port.

The OAuth grant and current turn journal live in `~/.config/forma-runner/` with owner-only permissions. Never copy these into a repository. Sign in again after revocation, expiry or a T3 origin change. Access can be revoked in T3 Settings → Sharing & access. The runner checks the private project path, grant lifetime and interrupt capability before picking up a timed job. If authorization is missing it leaves the job queued and logs an error. Cancel any unwanted queued work before reconnecting.

A single pass can start a real model request when there is queued work. Use `node forma/runner/runner.mjs OWNER/REPO "$PROJECT" dit mac-mini`. The provider and model default to codex and gpt-6.3-astra and can be selected with FORMA_PROVIDER and FORMA_MODEL for manual runs.

For polling while logged in on a Mac, run `python3 forma/runner/install-macos.py OWNER/REPO "$PROJECT" --landscape dit`. The installer creates one user LaunchAgent per landscape. It records absolute executable and checkout paths, without tokens. Keep the Mac awake. For the dit landscape, use these commands to inspect or stop the job.

```sh
launchctl print "gui/$(id -u)/org.forma.landscape.dit"
tail "$HOME/Library/Logs/org.forma.landscape.dit.log"
launchctl bootout "gui/$(id -u)/org.forma.landscape.dit"
```

To keep the job off after login, move its plist out of ~/Library/LaunchAgents after bootout. Stopping the poller does not interrupt a T3 turn.

## Continuous E1

A new task with `budget_minutes` uses one visible T3 thread. The first round launches a supervised turn. Subsequent rounds and expert replies continue in that thread. Previously started local Codex tasks retain their existing harness and budget. Each round consumes model usage.

- One wall-clock budget covers 1–240 whole minutes from first claim, including GitHub writes, downtime and time waiting for guidance. Queue time before pickup is free. Every prompt includes the final deadline and a synthesis window of 10% of the budget, capped at five minutes. A round starting inside that window requests a final synthesis. The runner never steers an unrelated turn.
- A local timer calls `t3_thread_interrupt` with the recorded thread and run IDs at expiry or on manual stop. GitHub polling for manual stops runs about every five seconds. The runner checks terminal status, retries unconfirmed interrupts and keeps the claim open until reconciliation. An outage, sleep or restart can delay interruption. A deadline does not guarantee a billing cap. T3 can also stop a turn directly.
- Each turn has a local journal entry and a GitHub progress event. After restart, the runner re-arms the local timer before contacting GitHub. A missing launch acknowledgment is reconciled by prompt marker. It never blindly resends the prompt. If another turn takes over the thread, automation yields to it. To resume research after a stop, queue a new timed task and optionally select the prior report.
- Each round returns a cumulative finding, decision and next step. A question goes to Inbox. Replying within budget requeues the same task. The runner saves each finding and claims the next round in one write. Completion, stalled or repeated output, invalid output, low activity storage or 24 rounds also end the loop. Previously saved reports survive interruption. Partial replies may be lost. There is no automatic topic selection, promotion, artifact production or proof verification.

## Single T3 execution

- The dashboard writes the private GitHub activity file. Each pass checks ownership and looks for an active run before claiming another job. The runner writes directly through GitHub, never pushes the working tree and never auto-pulls code. Refresh the private checkout with a fast-forward pull before editing it. Resolve any local changes separately.
- A claim uses the current file SHA. A run ID in the thread title permits recovery after an ambiguous launch. If no matching thread appears after three minutes, the runner records an interruption. Inspect T3 before manually retrying. Conflicting writes and connectivity failures are reconciled on the next pass. Use one runner identity per landscape.
- A completed response beginning with NEEDS_INPUT creates a checkpoint. Inbox guidance and follow-ups to completed reports use `t3 thread send` on the original thread. Each message queues exactly one run on the same task. Follow-ups are response events on the preceding run. Guidance remains attached to its checkpoint. An unavailable or busy thread fails the attempt without starting a new conversation.
- The runner records the thread before sending a continuation. It matches the new user prompt marker and the corresponding T3 run ID before accepting the answer. If acknowledgment is lost, it checks for the marker for up to three minutes without resending. T3's own permissions prompts and native waiting states require attention in T3. For T3, only queued work can be cancelled from the dashboard.
- The runner records a final answer of up to 32,000 characters, marks longer excerpts and leaves the research outcome open for review. This is an initial screening report. Later full E1 artifact production, independent proof checking and automatic promotion remain separate work.
- Reserve the landscape ID smoke for synthetic acceptance tests. The adapter sends only a constant connectivity request in that space. Never use it for research.

Run `node --test forma/runner/*.test.mjs forma/shared/*.test.mjs` for offline concurrency, retry, guidance and isolation tests. They use no live model or repository.
