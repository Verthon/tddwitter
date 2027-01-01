#!/bin/sh
for arg in "$@"; do
  case "$arg" in
    -w | --web | --web=*)
      echo "pr:open cannot request a review for a PR opened in the browser. Leave out $arg" >&2
      exit 1
      ;;
  esac
done

status=0
output=$(gh pr create "$@") || status=$?
echo "$output"
url=$(echo "$output" | grep -Eo '^https://[^[:space:]]+/pull/[0-9]+$' | tail -n 1)
[ -n "$url" ] || exit "$status"
if ! gh pr comment "$url" --body '@coderabbitai review'; then
  echo "The PR is open, but the review was not requested. Run pnpm pr:review $url" >&2
  exit 1
fi
exit "$status"
