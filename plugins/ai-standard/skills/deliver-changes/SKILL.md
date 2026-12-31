---
name: deliver-changes
description: Take a change from a branch to a pull request that is ready for review. Use before creating a branch or worktree, opening or updating a pull request, linking or restacking a GitHub stack, force-pushing, or when asked to run tidy.
---

# Deliver changes

The **base branch** is the feature branch when the work has one, and `main` otherwise. The repo's `CLAUDE.md` names any feature branch in use.

A repo that deploys `main` publishes on every merge. There, work that must not go live in parts gets a feature branch named `feature/<name>`, and its pull requests target that branch. One last pull request takes the feature branch to `main` when the work is complete.

## Branch and commit

- Work on a branch in a worktree, never on `main` or a feature branch. Branch from the base branch on `origin`.
- Commit each verified unit on the branch. Do not commit to or push `main` or a feature branch, and do not merge a pull request unless asked.

## Open a pull request

- Open one pull request against the base branch for each reviewable change. Open it ready for review, not as a draft, unless the work is unfinished.
- Before you open it, run the checks the change touches, and the `verify` skill when it applies.
- The description says what changed, what you ran and its result, and what you did not check. It ends with a **Decisions** section.
- GitHub closes an issue from `Fixes #<issue>` only when the pull request merges into the default branch. `tidy` closes it for a merge into a feature branch.
- Write `Fixes #<issue>` only when you have proven every item in the issue's **Done when** section. `tidy` takes that line as the proof, and ticks those items when the pull request merges. When an item is left, write `Part of #<issue>` instead.
- When the issue has a parent, also write `Part of #<parent>`. `tidy` closes a parent when its last sub-issue is closed and a merged pull request names it this way.
- Fix review comments on the same branch and push again.

## Link a stack

When the work has two or more pull requests that depend on each other, link all of them into one GitHub stack before you hand off. GitHub rebases the rest of a stack when a lower pull request merges, but it does not touch a pull request outside that stack, which then conflicts. `gh extension install github/gh-stack` installs the command.

1. Open each pull request with its description, based on the branch below it.
2. Run `gh stack link --base <base branch> <bottom PR> ... <top PR>` with every pull request number, bottom first. Always give `--base`. Without it, the command moves the bottom pull request to `main`, and its merge publishes the whole feature branch. Give it numbers, not branch names, because it pushes branches and creates missing pull requests itself.
3. Find the stack's number with `gh api 'repos/{owner}/{repo}/pulls/<top PR>' --jq .stack.number`, and list its pull requests with `gh api 'repos/{owner}/{repo}/stacks/<stack>' --jq '[.pull_requests[].number] | join(" ")'`. Check that it holds every one, in order, and that `gh pr view <bottom PR> --json baseRefName --jq .baseRefName` prints the base branch. If the base is wrong, run `gh stack unstack <stack>`, link again, and repeat this step. GitHub refuses to change the base of a pull request in a stack. Name the stack in your final message.
4. Add a later pull request to the same stack with `gh stack link <stack> <PR>`. The stack keeps its base, so this command needs no `--base`. Do not start a second one.

## Force-push

Force-pushing a pull request branch with a lease is fine, also while it is under review, such as after a rebase. Name the remote head you expect: `git push --force-with-lease=refs/heads/<branch>:<remote head> origin <branch>`. Never use a plain `--force`, and never force-push `main` or a feature branch.

Never rename a branch that heads an open pull request. GitHub closes the pull request.

## Finish

After you push and open the pull request, leave your worktree with `ExitWorktree` and `action: "keep"`. That releases the session's lock on the worktree, so `tidy` can remove it once the pull request merges, without waiting for this session to end. To fix review comments later, enter it again with `EnterWorktree` and its `path`.

Do not run `tidy` unless asked. I merge the pull requests, so I run it when I am ready. It removes the worktrees and branches of merged work, then ticks and closes the issues that the work finished. When you do run it, report what it kept and why. If the repo has no `tidy` command, run `${CLAUDE_PLUGIN_ROOT}/scripts/tidy/tidy.sh` inside the repo. A repo with more to clean, such as containers, does it in an executable `scripts/tidy-extra.sh`, which `tidy` runs last and passes `--dry-run`.
