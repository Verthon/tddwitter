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
locked_diff() {
  git diff --name-only -z HEAD -- docs/specs/locks.json ':(glob)**/*.acceptance.*'
  git ls-files --others --exclude-standard -z -- ':(glob)**/*.acceptance.*'
}

put_back() {
  kept=$(git rev-parse --absolute-git-dir)/implementer-rejected/$(date +%Y%m%d-%H%M%S)-$$
  locked_diff | tr '\0' '\n' | while IFS= read -r file; do
    if [ -e "$file" ]; then
      mkdir -p "$kept/$(dirname "$file")" && mv "$file" "$kept/$file" || exit 1
    fi
    if git cat-file -e "HEAD:$file" 2>/dev/null; then
      git checkout -q HEAD -- "$file" || exit 1
    fi
  done
}

case "$(field .hook_event_name)" in
  PostToolUse | PostToolUseFailure)
    changed=$(git status --porcelain -- docs/specs .claude .agents .githooks .github scripts ':(glob)**/*.acceptance.*') || block "cannot check the locked files"
    [ -z "$changed" ] && exit 0
    put_back || block "your last call changed locked files and they could not be put back: $changed"
    block "your last call changed locked files. Tests and locks were put back, the changed versions are in $kept: $changed"
    ;;
esac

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
