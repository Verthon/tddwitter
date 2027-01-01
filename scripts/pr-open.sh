#!/bin/sh
set -e
output=$(gh pr create "$@")
echo "$output"
url=$(echo "$output" | grep -Eo '^https://[^[:space:]]+/pull/[0-9]+$' | tail -n 1 || true)
[ -n "$url" ] || exit 0
if ! gh pr comment "$url" --body '@coderabbitai review'; then
  echo "The PR is open, but the review was not requested. Run pnpm pr:review" >&2
  exit 1
fi
