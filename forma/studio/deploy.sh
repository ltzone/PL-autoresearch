#!/bin/sh
set -eu
cd "$(dirname "$0")"
project=${1:?Specify a Google Cloud project ID}
npm ci --no-fund --no-audit
npm test
npm run build
# Stage an explicit allowlist, never the working tree.
stage=$(mktemp -d)
cp Dockerfile serve.mjs "$stage/"
cp -R dist "$stage/"
gcloud run deploy forma --source "$stage" --project "$project" --region asia-east2 \
  --allow-unauthenticated --min-instances 0 --max-instances 2 --cpu 1 --memory 512Mi \
  --concurrency 80 --cpu-throttling --quiet
