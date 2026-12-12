# Forma cloud pilot

[Open Forma](https://pl-theory-vooidtos.web.app). The public page starts in local mode. Choose Sign in, use an individual code and read the research-use notice. Only the cloud workspace calls models. Refresh or sign out to forget a code. A new login reopens that person's submitted work. Use one editing tab and wait for Synced before closing. Export a branch before refreshing if saving fails.

## Invites

Run these commands from the studio directory under a Google Cloud CLI account with Firestore access to `pl-theory-vooidtos`. The private directory below is outside the repository. Use a new file per person.

```sh
private="$HOME/Library/Application Support/PL-autoresearch"
python3 issue-invite.py "$private/colleague-01.txt"
```

Deliver the file privately. Possession grants read/write access to the entire corresponding workspace and use of the group gateway. Never share the owner file. Keep the file if you may need to revoke access. To disable one participant, run the following.

```sh
python3 revoke-invite.py "$private/colleague-01.txt"
```

Revocation blocks future workspace requests. Submitted tasks may finish. Existing research is retained. Access codes are random and the database uses a SHA-256 digest as the workspace identifier. The browser keeps the code in memory. The model credential lives in Secret Manager.

## Data available for replay

- Each cloud workspace snapshot in Firestore contains branches, document versions, submitted messages, anchored quotes and checks. The latest research notice acknowledgment is saved with edits. Unsent drafts are excluded. Treat message times and notice times as client supplied.
- Each submitted model job under `users/{digest}/runs/{id}` records the exact serialized request including its document, selected context and question, the branch, model, protocol number, server timestamps, status and final result or failure. The model payload is reconstructed with `api/researcher.mjs`. Use the corresponding source revision for the prompt. Retries may create distinct records. Do not count inherited messages on a fork twice.
- Theory and formatting use separate histories of up to 24 messages. Older turns drop first when the request approaches 220,000 bytes. Paper and Lean requests reference the selected reply and its original document. The application does not persist model reasoning or intermediate Lean repair interactions. The external group gateway receives model input. Its own retention policy is separate.
- The pilot limits each code to 100 jobs per UTC day. A workspace must fit below 850,000 compressed bytes. Use branch JSON exports for backups. No automatic retention deadline or centralized playback interface is configured.
- A Lean pass applies to the generated statement named `result`. Compare that statement and its definitions with the informal claim before relying on it. The private worker runs a restricted standalone Lean 4.36 file with Init or Std, checks compilation and inspects dependencies on axioms. It does not build arbitrary projects. Paper arguments remain unmechanized.

## Operating the deployment

The Google project is `pl-theory-vooidtos`. Firebase Hosting publishes only `dist/` and forwards `/api/**` to Cloud Run in `asia-east2`. The API uses Firestore, Secret Manager and Cloud Tasks queue `forma`. The queue sends an opaque per-job ticket to the API. The private Lean service accepts authenticated invocations by the API service account. Keep the worker identity free of project roles and provider credentials. Keep the checker private on redeploys.

For Hosting releases follow README.md. The older deploy.sh builds a separate static-only Cloud Run service and does not release this site. For service updates keep the existing Cloud Run settings and identities. Build each service from its own directory only.

```sh
project=pl-theory-vooidtos
gcloud run deploy forma-lean --project "$project" --region asia-east2 --source lean-worker --no-allow-unauthenticated
gcloud run deploy forma-api --project "$project" --region asia-east2 --source api
```

For credential rotation create a new version of secret `forma-model` containing the gateway base URL, key and selected model as JSON fields `base`, `key`, `model`. Change the pinned version of the API's `PROVIDER` binding, test it and disable the previous version. Keep gateway credentials out of source, terminal history and frontend builds. A monthly project budget alert is advisory. It cannot stop usage or guarantee a subscription credit.
