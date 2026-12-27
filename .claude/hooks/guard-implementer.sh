#!/bin/sh
input=$(cat)
field() { printf '%s' "$input" | jq -r "$1 // \"\""; }

[ "$(field .agent_type)" = "implementer" ] || exit 0

block() {
  echo "BLOCKED: $1. You write code against locked tests; you never change the tests, the locks or the checks. If one looks wrong, stop and report it (implement-spec, \"Stop and report\")." >&2
  exit 2
}

root=$(git -C "$(field .cwd)" rev-parse --show-toplevel) || block "cannot check the locked files"
cd "$root" || block "cannot check the locked files"
dirty() { git status --porcelain -- "$@"; }
locked_diff() { git diff --name-only -z HEAD -- docs/specs/locks.json ':(glob)**/*.acceptance.*'; }

if [ "$(field .hook_event_name)" = "PostToolUse" ]; then
  changed=$(dirty docs/specs .claude .agents .githooks .github scripts ':(glob)**/*.acceptance.*') || block "cannot check the locked files"
  [ -z "$changed" ] && exit 0
  locked_diff | xargs -0 git checkout -q HEAD -- || block "your last call changed locked files and they could not be put back: $changed"
  block "your last call changed locked files. Tests and locks were put back: $changed"
fi

[ -z "$(locked_diff | tr '\0' ' ')" ] || block "tests or locks have uncommitted changes, the lead agent commits the lock first"

if [ "$(field .tool_name)" = "Bash" ]; then
  cmd=$(field .tool_input.command)
  printf '%s' "$cmd" | grep -Eq '(^|[^[:alnum:]_.-])git([[:space:]]|$)' && block "git is not yours to run"
  printf '%s' "$cmd" | grep -Eq 'spec:lock|check-locks' && block "setting a lock"
  exit 0
fi

path=$(field '.tool_input.file_path // .tool_input.notebook_path')
printf '%s' "$path" | grep -Eq '(^|/)docs/specs/|\.acceptance\.|(^|/)\.(agents|githooks|github)/|(^|/)\.claude/(agents|hooks|skills|settings)|(^|/)scripts/(check-|acceptance-tests|__tests__/)' && block "$path is locked"
exit 0
