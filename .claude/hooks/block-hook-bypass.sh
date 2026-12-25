#!/bin/sh
cmd=$(jq -r '.tool_input.command // ""')

block() {
  echo "BLOCKED: $1. Git hooks (lint, type-check, tests) must not be skipped. If a hook fails, fix the cause or stop and report the failure to the user." >&2
  exit 2
}

echo "$cmd" | grep -Eq -- '--no-verify' && block "--no-verify"
echo "$cmd" | grep -Eq 'git[[:space:]].*commit([[:space:]].*)?[[:space:]]-[a-zA-Z]*n[a-zA-Z]*([[:space:]]|$)' && block "git commit -n"
echo "$cmd" | grep -Eq 'core\.hooksPath' && echo "$cmd" | grep -Evq 'core\.hooksPath[[:space:]]+\.githooks' && block "overriding core.hooksPath"

if echo "$cmd" | grep -Eq '(pnpm|npm)([[:space:]]+-[^[:space:]]+)*([[:space:]]+run)?[[:space:]]+spec:lock|check-locks\.mjs[[:space:]]+--update|>[[:space:]]*[^[:space:]]*locks\.json'; then
  echo "BLOCKED: only the maintainer locks a spec. Stop and ask them to read the acceptance tests and run: pnpm spec:lock <name>" >&2
  exit 2
fi
exit 0
