#!/bin/sh
# Only an explicitly selected release corpus is shared with every pilot user.
set -eu
cd "$(dirname "$0")/.."
papers=
if [ "$#" -ne 0 ]; then
  if [ "$#" -ne 2 ] || [ "$1" != "--shared-papers" ] || [ "${2#/}" = "$2" ]; then
    echo "usage: $0 [--shared-papers /absolute/release-directory]" >&2
    exit 2
  fi
  repo=$(cd .. && pwd -P)
  papers=$(cd -P "$2" && pwd -P)
  case "$papers/" in
    "$repo/"*) echo 'Use a separate release directory outside the repository.' >&2; exit 2 ;;
  esac
fi
project=pl-theory-vooidtos
region=asia-east2
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
mkdir "$stage/papers"
touch "$stage/papers/.keep"
cp agent/Dockerfile agent/package.json agent/package-lock.json agent/pl-design.md \
  agent/gateway.mjs agent/harness.mjs agent/service.mjs agent/tools.mjs "$stage/"
if [ -n "$papers" ]; then
  for file in "$papers"/*.txt; do
    if [ -f "$file" ] && [ ! -L "$file" ]; then
      cp "$file" "$stage/papers/"
    fi
  done
fi
gcloud run deploy forma-codex --source "$stage" --project "$project" --region "$region" \
  --service-account="forma-codex@$project.iam.gserviceaccount.com" --no-allow-unauthenticated \
  --min-instances=0 --max-instances=3 --cpu=1 --memory=1Gi --concurrency=1 \
  --timeout=850 --execution-environment=gen2 --cpu-throttling
gcloud run services add-iam-policy-binding forma-codex --project "$project" --region "$region" \
  --member="serviceAccount:forma-api@$project.iam.gserviceaccount.com" --role=roles/run.invoker
