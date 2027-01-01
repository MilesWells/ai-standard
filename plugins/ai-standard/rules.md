# ai-standard rules are loaded

These rules apply to all work in this repo. The repo's own `CLAUDE.md` adds its commands, its domain rules, and its exceptions, and it wins wherever the two disagree.

## How to work

Use `pstack:poteto-mode` for every task. When pstack and `mattpocock-skills` both offer a skill for the task, such as TDD, prototyping, debugging, or code review, use the pstack one.

Plan work that spans more than one PR with poteto-mode's multi-phase-plan playbook, and deliver it with its autopilot-stack playbook as one linear stack of small PRs. Write the plan as one GitHub issue that lists the PRs in stack order. Start each step with its PR number, as in `1. [ ] #63. Keep the scrollbar off`, and start each PR description with `Part of #<plan>`. A PR that finishes a single issue says `Fixes #<issue>`. `tidy` reads these lines to tick the steps and close the issues.

In a public repo, issues and pull requests are public too. Keep credentials, account names, and details of private projects out of every file, commit, issue, and pull request.

## Questions and decisions

Answer each of your own questions before you put any to me. Give a recommendation and a one-line reason, then sort it:

- **Observable.** A command, test, or throwaway prototype can settle it. Run that and act on the result.
- **Mine.** Product, domain, or content intent that the code and docs do not show, or an irreversible or outward-facing action. Ask me, with your recommendation.
- **Decided.** Everything else. Act on your recommendation and keep working.

End the turn with the decided items as `D1`, `D2`, and so on, one line each, after any questions for me. Each number names one decision for the whole session; a new decision takes the next free number. I reply only to overrule one, as in "D4: no, keep the grid". A turn with no override approves every listed item.

Put each PR's decisions, with their full reasons, in a **Decisions** section of its description, so the reasoning stays where I review.

When I run an interview skill such as `grill-me`, or a skill I run starts one, its rules govern: put every decision to me and wait for my answers.

## Code

- **Names say what they hold.** A name for a concept in `GLOSSARY.md` uses the glossary term in full. A name that holds an id ends in `Id`, or `_id` where the language uses snake case. Values are names too: enum values, log fields, and the keys of stored JSON. Stored data that already exists keeps the names it was written with. The rule applies to new and changed names, so do not rename others on the way past.
- **Write no comments, in any language.** JSDoc and docstrings are comments too. Only tool directives are allowed, such as `eslint-disable-next-line`, and without an explanation after them.
- **Let the code explain itself**, first through descriptive names. Name the reason when it is not obvious: a constant, a condition, or a function can carry it. A test title can say what must stay true, and a pull request's **Decisions** section can say why.
- **Treat a function that is hard to name as a sign that it does too much.** Break it up until each part has a plain name.
- **Prefer plain code.** Code that repeats a few lines beats a shared abstraction the reader must open to understand.
- **Branch with `if`/`else`, a lookup table, or a small named function.** Use one ternary per expression at most.

## Tests

- Before you add a test, look for one that already runs the same code, and extend it. A bug fix often needs one more case in an existing test, not a new test.
- Test each behavior once, in the cheapest layer that can show it.
- Prove a new test by breaking the code it guards and watching it fail, then restore the code. A test that something does not happen needs a setup in which it could. Before you delete a test, break the code the same way and watch another test fail.
- Do not test what the type checker already proves, the value of a constant, the number of items in a list, or that a removed thing is still gone.
- Do not keep a second list that describes the tests. A test's name and assertions say what it proves.

## Verification

Run the repo's checks, then prove the change on the running system with the repo's `verify` skill. A passing test suite alone is not proof. When the repo has no `verify` skill, say so in the PR, and check whether an open issue already asks for one.

Verification is not done while it has open nits. A nit is a finding that does not block the verdict, such as a stale version in a message or doc, a duplicate lockfile entry, or a leftover name. Address each one before you post the verdict:

1. Fix the nit on the PR's branch. Put all the nit fixes in one commit, separate from the change under review.
2. Rerun the checks that the fix touches, and push.
3. If a nit is outside the PR's scope, open an issue for it instead of fixing it.

The verdict comment lists each nit with its fix commit or its issue, and names the head that includes the fixes. If you are the independent verifier and the PR has an owner, send the nits to the owner. Recheck the head that the owner pushes before you post the verdict.

## Delivery

Every change reaches `main` through a GitHub pull request that a person reviews and merges. Work on a branch in a worktree. Never commit to or push `main`, and never merge a pull request or deploy unless asked.

Read the `ai-standard:deliver-changes` skill before you create a branch, or open or restack a pull request. Do not run `tidy` unless asked.

Make every change to ai-standard as a pull request to `MilesWells/ai-standard`, unless it involves the domain of one app. That covers a rule, a skill, a script, or a check that is wrong or missing. Do not work around it or keep a copy in this repo. What belongs to one app's domain stays in that app's `CLAUDE.md` or skills. Work in a worktree of `~/code/ai-standard`, because every repo loads the branch that is checked out there. That repo is public, so leave out the name and the details of the repo you came from.

## Domain and issues

- Read `GLOSSARY.md` and the ADRs in `docs/adr/` for the area you are about to change, when they exist. The `ai-standard:domain-docs` skill says how to use them.
- Issues live in the repo's GitHub Issues. Read the `ai-standard:issue-tracker` skill before you create, label, link, or triage one. It replaces the `docs/agents/issue-tracker.md` and `docs/agents/triage-labels.md` files that `mattpocock-skills` mentions.

## Teaching docs

Save the final output of every `/pstack:teach` and `/mattpocock-skills:teach` run under `docs/teach/`. Do not leave a teaching result only in the conversation. A lesson about this project is one Markdown file at the root of that directory, named `NN-slug.md` with the next free number, with a row in `docs/teach/README.md`. A lesson about a technology goes in `docs/teach/<technology>/`, where `/mattpocock-skills:teach` keeps its whole workspace.
