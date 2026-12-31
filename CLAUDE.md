# ai-standard

The shared coding and process standards, as Claude Code plugins. `README.md` says how they reach a repo.

## Standards

The coding and process rules for this repo come from the Claude Code plugins `ai-standard`, `ai-standard-typescript`. Your context must have a heading "<plugin> rules are loaded" for each one. If one is missing, do no work. Say which one is missing and that `~/code/ai-standard/setup/ai-standard.ts setup` reports what it needs, then stop.

This file adds what only this repo needs: its commands, its domain rules, and its exceptions. It wins wherever it and the plugins disagree.

## Commands

- `pnpm test` runs lint, the comment check, the type check, and every test.
- `claude plugin validate .` checks the marketplace and its plugins.
- `claude --plugin-dir plugins/ai-standard` starts a session with the plugin from this checkout. Without it, a session in a worktree loads the plugins from the main checkout.

## Rules

- This repo is public. Name no private repo, and copy no detail from one into a rule, an example, or an issue.
- Every session in every repo pays for `rules.md`. Keep a rule there only if most tasks need it, and put a procedure in a skill. A test holds each file under the 10,000 characters that a hook can load.
- Put a rule in the core only if it holds in any language. A rule about a technology goes in its pack, and a rule about one app stays in that app.
- A plugin whose dependency is missing does not load, and Claude Code does not say so. Declare a dependency only when the plugin's own text calls it.
- A change to `tidy` reaches every repo at once, and `tidy` deletes branches. Cover each change in `test/tidy.test.ts`.
- A new gap that setup files needs an id that never changes, because the id is what stops a second issue.
