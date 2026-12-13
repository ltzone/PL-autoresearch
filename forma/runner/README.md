# Local T3 runner

This pilot handles one queued read-only E1 exploration at a time. It requires an owner-controlled private GitHub repository with no untrusted writers, a matching trusted checkout, Node 22.20+, GitHub CLI signed in as the owner and T3 Code running with the project registered. T3 Workflows is optional. The runner uses the CLI thread commands and the project's configured permissions. The prompt requests a read-only report. Enforce any required execution restrictions in T3 itself.

## Connect

From the public repository root, install the validator with `npm --prefix protocol ci`. Set `PROJECT` to your private checkout's absolute path. Register it once via `t3 project add "$PROJECT"` if necessary. Follow the [workspace layout](../landscape/README.md) and keep the same catalog locally and in GitHub. Verify a local project with `t3 thread list --project "$PROJECT" --json`.

A single pass can start a real model request when there is queued work. Use `node forma/runner/runner.mjs OWNER/REPO "$PROJECT" dit mac-mini`. The provider and model default to codex and gpt-6.3-astra and can be selected with FORMA_PROVIDER and FORMA_MODEL for manual runs.

For polling while logged in on a Mac, run `python3 forma/runner/install-macos.py OWNER/REPO "$PROJECT" --landscape dit`. The installer creates one user LaunchAgent per landscape. It records absolute executable and checkout paths, without tokens. The Mac must be awake and T3 available. For the dit landscape, use these commands to inspect or stop the job.

```sh
launchctl print "gui/$(id -u)/org.forma.landscape.dit"
tail "$HOME/Library/Logs/org.forma.landscape.dit.log"
launchctl bootout "gui/$(id -u)/org.forma.landscape.dit"
```

To keep the job off after login, move its plist out of ~/Library/LaunchAgents after bootout. Stopping the poller does not interrupt a T3 turn.

## Execution

- The dashboard writes the private GitHub activity file. Each pass checks ownership and looks for an active run before claiming another job. The runner writes directly through GitHub, never pushes the working tree and never auto-pulls code. Refresh the private checkout with a fast-forward pull before editing it. Resolve any local changes separately.
- A claim uses the current file SHA. A run ID in the thread title permits recovery after an ambiguous launch. If no matching thread appears after three minutes, the runner records an interruption. Inspect T3 before manually retrying. Conflicting writes and connectivity failures are reconciled on the next pass. Use one runner identity per landscape.
- A completed response beginning with NEEDS_INPUT creates a checkpoint. Inbox guidance starts a new attempt using the previous questions and latest guidance. T3's own permissions prompts and native waiting states require attention in T3. The dashboard only cancels queued work.
- The runner records a final answer of up to 32,000 characters, marks longer excerpts and leaves the research outcome open for review. This is an initial screening report. Later full E1 artifact production, independent proof checking and automatic promotion remain separate work.
- Reserve the landscape ID smoke for synthetic acceptance tests. The adapter sends only a constant connectivity request in that space. Never use it for research.

Run `node --test forma/runner/*.test.mjs forma/shared/*.test.mjs` for offline concurrency, retry, guidance and isolation tests. They use no live model or repository.
