#!/bin/sh
set -eu
cd "$(dirname "$0")"
project=${1:?Specify the hosting project}
npm run build
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
cp Dockerfile serve.mjs "$stage/"
cp -R dist "$stage/"
gcloud run deploy forma-landscape --source "$stage" --project "$project" --region asia-east2 \
  --min-instances 0 --max-instances 2 --memory 512Mi --cpu 1 --cpu-throttling \
  --allow-unauthenticated --quiet
