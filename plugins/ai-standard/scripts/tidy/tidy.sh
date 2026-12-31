#!/usr/bin/env bash
set -euo pipefail

if [[ ${1:-} == --help ]]; then
  echo "usage: tidy.sh [--dry-run]"
  echo "Run it inside a repo. It removes the worktrees in .claude/worktrees and the local branches whose work is"
  echo "merged, ticks and closes the GitHub issues that work finished, then runs scripts/tidy-extra.sh if the repo has one."
  exit 0
fi

DRY_RUN=
[[ ${1:-} == --dry-run ]] && DRY_RUN=1

TIDY_FOLDER=$(cd "$(dirname "$0")" && pwd)
cd "$(git rev-parse --show-toplevel)"
MAIN_CHECKOUT=$(git rev-parse --path-format=absolute --git-common-dir | xargs dirname)
THIS_CHECKOUT=$(git rev-parse --show-toplevel)
MINUTES_PER_DAY=1440
CLAUDE_LOCK='^claude\ session\ .*\(pid\ ([0-9]+)\ start\ ([0-9]+)\)$'

run_unless_dry() {
  if [[ -n $DRY_RUN ]]; then echo "would: $*"; else "$@"; fi
}

is_in_main() {
  git merge-base --is-ancestor "$1" origin/main
}

was_rebased_into_main() {
  local commits
  commits=$(git cherry origin/main "$1") && ! grep -q '^+' <<<"$commits"
}

has_merged_pull_request() {
  [[ $(gh pr list --state merged --head "$1" --json number --jq length 2>/dev/null || echo 0) -gt 0 ]]
}

is_finished() {
  is_in_main "$1" || was_rebased_into_main "$1" || has_merged_pull_request "$1"
}

was_used_in_the_last_day() {
  [[ -n $(find "$(git -C "$1" rev-parse --absolute-git-dir)/logs/HEAD" -mmin "-$MINUTES_PER_DAY" 2>/dev/null) ]]
}

has_uncommitted_changes() {
  [[ -n $(git -C "$1" status --porcelain) ]]
}

process_start_ticks() {
  sed 's/.*) //' "/proc/$1/stat" 2>/dev/null | cut -d' ' -f20
}

is_claude_lock() {
  [[ $1 =~ $CLAUDE_LOCK ]]
}

is_locked_by_a_running_session() {
  [[ $1 =~ $CLAUDE_LOCK && $(process_start_ticks "${BASH_REMATCH[1]}") == "${BASH_REMATCH[2]}" ]]
}

is_removable_location() {
  [[ $1 != "$MAIN_CHECKOUT" && $1 != "$THIS_CHECKOUT" && $1 == "$MAIN_CHECKOUT/.claude/worktrees/"* ]]
}

list_worktrees() {
  git worktree list --porcelain | awk -v OFS='\t' '
    /^worktree / { path = substr($0, 10); branch = ""; lock = "" }
    /^branch /   { branch = substr($0, 19) }
    /^detached/  { branch = "(detached)" }
    /^locked/    { lock = length($0) > 7 ? substr($0, 8) : "no reason given" }
    /^$/         { if (branch != "") print path, branch, lock; branch = "" }
    END          { if (branch != "") print path, branch, lock }'
}

reason_to_keep_worktree() {
  local path=$1 branch=$2 lock=$3
  if ! has_merged_pull_request "$branch" && was_used_in_the_last_day "$path"; then
    echo "no merged pull request and used in the last day"
  elif has_uncommitted_changes "$path"; then
    echo "uncommitted changes"
  elif [[ -n $lock ]] && ! is_claude_lock "$lock"; then
    echo "locked ($lock)"
  elif [[ -n $lock ]] && is_locked_by_a_running_session "$lock"; then
    echo "in use by a running Claude session"
  fi
}

declare -A IN_WORKTREE
CLEANED_BRANCHES=()

remove_branch() {
  run_unless_dry git branch -D "$1" >/dev/null
  CLEANED_BRANCHES+=("$1")
}

tidy_worktree() {
  local path=$1 branch=$2 lock=$3 reason
  is_removable_location "$path" || return 0
  if [[ $branch == "(detached)" ]]; then
    is_in_main "$(git -C "$path" rev-parse HEAD)" || return 0
  else
    is_finished "$branch" || return 0
  fi
  reason=$(reason_to_keep_worktree "$path" "$branch" "$lock")
  if [[ -n $reason ]]; then
    echo "keep $path: $reason"
    return 0
  fi
  [[ -n $lock ]] && run_unless_dry git worktree unlock "$path"
  echo "worktree $path"
  run_unless_dry git worktree remove "$path"
  [[ $branch != "(detached)" ]] && remove_branch "$branch"
  unset "IN_WORKTREE[$branch]"
}

git fetch --prune --quiet origin

while IFS=$'\t' read -r path branch lock; do
  IN_WORKTREE[$branch]=1
  tidy_worktree "$path" "$branch" "$lock"
done < <(list_worktrees)
run_unless_dry git worktree prune

for branch in $(git for-each-ref --format='%(refname:short)' refs/heads); do
  [[ $branch == main || -n ${IN_WORKTREE[$branch]:-} ]] && continue
  is_finished "$branch" || continue
  echo "branch $branch"
  remove_branch "$branch"
done

node "$TIDY_FOLDER/update-issues.ts" ${DRY_RUN:+--dry-run} -- "${CLEANED_BRANCHES[@]}"

if [[ -x scripts/tidy-extra.sh ]]; then
  scripts/tidy-extra.sh ${DRY_RUN:+--dry-run}
fi
