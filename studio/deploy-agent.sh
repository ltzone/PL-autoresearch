#!/bin/sh
# Deploy only the worker, the fixed PL skill and the local text-paper corpus.
set -eu
cd "$(dirname "$0")"
project=pl-theory-vooidtos
region=asia-east2
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
mkdir "$stage/papers"
touch "$stage/papers/.keep"
cp agent/Dockerfile agent/package*.json agent/*.mjs agent/pl-design.md "$stage/"
find ../literature/papers -maxdepth 1 -type f -name '*.txt' -exec cp {} "$stage/papers/" \;
gcloud run deploy forma-codex --source "$stage" --project "$project" --region "$region" \
  --service-account="forma-codex@$project.iam.gserviceaccount.com" --no-allow-unauthenticated \
  --min-instances=0 --max-instances=3 --cpu=1 --memory=1Gi --concurrency=1 \
  --timeout=850 --execution-environment=gen2 --cpu-throttling
gcloud run services add-iam-policy-binding forma-codex --project "$project" --region "$region" \
  --member="serviceAccount:forma-api@$project.iam.gserviceaccount.com" --role=roles/run.invoker
