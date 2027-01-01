#!/bin/sh
cmd=$(jq -r '.tool_input.command // ""')

block() {
  echo "BLOCKED: $1. Git hooks (lint, type-check, tests) must not be skipped. If a hook fails, fix the cause or stop and report the failure to the user." >&2
  exit 2
}

echo "$cmd" | grep -Eq -- '--no-verify' && block "--no-verify"
echo "$cmd" | grep -Eq 'git[[:space:]].*commit([[:space:]].*)?[[:space:]]-[a-zA-Z]*n[a-zA-Z]*([[:space:]]|$)' && block "git commit -n"
echo "$cmd" | grep -Eq 'core\.hooksPath' && echo "$cmd" | grep -Evq 'core\.hooksPath[[:space:]]+\.githooks' && block "overriding core.hooksPath"

if echo "$cmd" | grep -Eq '>[[:space:]]*[^[:space:]]*locks\.json'; then
  echo "BLOCKED: locks.json is never written by hand. After the maintainer's ok to the behaviour, the agent that wrote the tests runs pnpm spec:lock <name>. Rule: docs/specs/README.md" >&2
  exit 2
fi

unquoted=$(echo "$cmd" | sed -E -e 's/"([^"$`]|\$[^"(`])*"//g' -e "s/'[^']*'//g")
start='(^|[;&|(])[[:space:]]*([A-Za-z_][A-Za-z0-9_]*=[^[:space:]]*[[:space:]]+)*(rtk[[:space:]]+(proxy[[:space:]]+)?)?'
flags='(-[^[:space:]]+([[:space:]]+[^-[:space:]][^[:space:]]*)?[[:space:]]+)*'
if echo "$unquoted" | grep -Eq "${start}gh[[:space:]]+${flags}pr[[:space:]]+${flags}(create|new)([[:space:];&|)]|\$)"; then
  echo "BLOCKED: gh pr create does not request a review. Run pnpm pr:open with the same arguments. Rule: AGENTS.md" >&2
  exit 2
fi
exit 0
