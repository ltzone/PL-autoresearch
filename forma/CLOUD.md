# Forma cloud pilot

[Open Forma](https://pl-theory-vooidtos.web.app). The public page starts in local mode. Choose Sign in, use an individual code and read the research-use notice. Only the cloud workspace calls models. Refresh or sign out to forget a code. A new login reopens that person's submitted work. Use one editing tab and wait for Synced before closing. Export a branch before refreshing if saving fails.

## Invites

Run the commands in this guide from `forma/` under a Google Cloud CLI account with Firestore access to `pl-theory-vooidtos`. The private directory below is outside the repository. Use a new file per person.

```sh
private="$HOME/Library/Application Support/PL-autoresearch"
python3 infra/issue-invite.py "$private/colleague-01.txt"
```

Deliver the file privately. Possession grants read/write access to the entire corresponding workspace and use of the group gateway. Never share the owner file. Keep the file if you may need to revoke access. To disable one participant, run the following.

```sh
python3 infra/revoke-invite.py "$private/colleague-01.txt"
```

Revocation blocks future workspace requests. Submitted tasks may finish. Existing research is retained. Access codes are random and the database uses a SHA-256 digest as the workspace identifier. The browser keeps the code in memory. The model credential lives in Secret Manager.

## Data available for replay

- Each cloud workspace snapshot in Firestore contains branches, document versions, submitted messages, anchored quotes and checks. The latest research notice acknowledgment is saved with edits. Unsent drafts are excluded. Treat message times and notice times as client supplied.
- Each submitted model job under `users/{digest}/runs/{id}` records the exact serialized request including its document, selected context and question, the branch, model, protocol number, server timestamps, status and final result or failure. The model payload is reconstructed with `api/researcher.mjs`. Use the corresponding source revision for the prompt. Retries may create distinct records. Do not count inherited messages on a fork twice.
- Direct responses and Codex context reconstruction use up to 24 messages from the same channel. Native Codex continuation can use a longer filtered thread history. Older turns drop first when the request approaches 220,000 bytes. Paper and Lean requests reference the selected reply and its original document. The application does not persist model reasoning or intermediate Lean repair interactions. The external group gateway receives model input. Its own retention policy is separate.
- The pilot limits each code to 100 jobs per UTC day. A workspace must fit below 850,000 compressed bytes. Use branch JSON exports for backups. No automatic retention deadline or centralized playback interface is configured.
- A Lean pass applies to the generated statement named `result`. Compare that statement and its definitions with the informal claim before relying on it. The private worker runs a restricted standalone Lean 4.36 file with Init or Std, checks compilation and inspects dependencies on axioms. It does not build arbitrary projects. Paper arguments remain unmechanized.

## Operating the deployment

The Google project is `pl-theory-vooidtos`. Firebase Hosting publishes only `studio/dist/` and forwards `/api/**` to Cloud Run in `asia-east2`. The API uses Firestore, Secret Manager and Cloud Tasks queue `forma`. The queue sends an opaque per-job ticket to the API. The private Lean service accepts authenticated invocations by the API service account. Keep the worker identity free of project roles and provider credentials. Keep the checker private on redeploys.

For Hosting releases follow [the Studio guide](studio/README.md) from `forma/studio/`. The older `studio/deploy.sh` builds a separate static-only Cloud Run service and does not release this site. For service updates keep the existing Cloud Run settings and identities. Build each service from its own directory only.

```sh
project=pl-theory-vooidtos
gcloud run deploy forma-lean --project "$project" --region asia-east2 --source lean-worker --no-allow-unauthenticated
gcloud run deploy forma-api --project "$project" --region asia-east2 --source api
```

For credential rotation create a new version of secret `forma-model` containing the gateway base URL, key and selected model as JSON fields `base`, `key`, `model`. Change the pinned version of the API's `PROVIDER` binding, test it and disable the previous version. Keep gateway credentials out of source, terminal history and frontend builds. A monthly project budget alert is advisory. It cannot stop usage or guarantee a subscription credit.

## Codex worker

The private Cloud Run service `forma-codex` runs one request per instance at a time, up to three instances and zero minimum. The existing queue dispatches through the API. Only the API service account receives the worker invoker role. The worker has access to the model secret and no Firestore role. The API authenticates each worker heartbeat with a per-job ticket. The Codex process uses an isolated temporary home, read-only sandbox, disabled shell and subagents, and a single-use environment with a temporary loopback proxy credential. The group key stays in the worker parent. Each run has its own process, closed on completion. The service does not mount the research repository.

The API uses `CODEX_URL` for the worker's Cloud Run audience. The worker has `API_URL` for callbacks and the pinned `PROVIDER` secret version. Rotate the binding on both API and worker. After the initial provisioning, run `./infra/deploy-agent.sh` from `forma/` to stage and deploy the worker **with an empty corpus**. This replaces any corpus in the previous image. Search returns an explicit empty result. To publish a reviewed corpus for every pilot user, use `./infra/deploy-agent.sh --shared-papers /absolute/release-directory`. Only non-hidden regular top-level `.txt` files are copied. The directory must be outside the repository. Never point it at an individual researcher's library. Private workspace retrieval is future work.

The deployed PL instructions come from `agent/pl-design.md`, with the SHA-256 digest recorded for each completed turn. The CLI version is pinned in the worker lockfile. Test start, continuation and fork before changing it because the tool and session formats are version-dependent.

Studio job protocol 2 is independent of [research exchange v1](../protocol/README.md). It adds the engine, web permission, previous run ID, steering events and model tool summaries. A private checkpoint under each completed Codex job contains the compressed, filtered main conversation and runtime metadata. Tool payloads, commentary and reasoning items are excluded from that checkpoint. The temporary Codex workspace is removed after the request. Browser exports include the expert's guidance, proposal decisions, and model activity summaries, without private checkpoints. The private service restores checkpoints only through the signed-in user's own run collection. Checkpoints exceeding 450,000 compressed bytes or 2.8 MB of text are skipped. If no usable checkpoint exists, the next turn starts from visible context and the pinned spec. These checkpoints support continuity, not exact deterministic replay.

The API reports progress via polling, including tool states, any available final-answer preview, and a maximum of six steering messages per run. A run may call the provider multiple times. Limits include 20 Codex provider requests, 16 custom tool calls, four online searches and 13 minutes per worker invocation. The 100-job daily allowance counts jobs, not underlying provider calls. Online search uses a separate gateway request with the hosted web search tool and requires a completed search event. Source links include search results and may be broader than the citations in the answer.
