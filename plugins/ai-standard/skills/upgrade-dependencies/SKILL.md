---
name: upgrade-dependencies
description: Plan and deliver an upgrade of a repo's dependencies to their latest releases, majors and breaking changes included, as one GitHub issue and a linear stack of verified PRs. Not for CVE triage or security patching.
disable-model-invocation: true
---

# Upgrade dependencies

Run this under `pstack:poteto-mode`. If the repo has its own notes on upgrades, such as an inventory script, peer-locked groups, or pins that must not move, read those first. They add to this skill.

## 1. Inventory

List every pin with its current version, its latest release, and the files that pin it. `pnpm outdated -r` covers npm packages. It misses these, so find them yourself:

- Container images, the Node runtime (`engines`, version files, images), `packageManager`, and workspace overrides.
- A package renamed at a major (`@sinclair/typebox` 0.34 became `typebox` 1.x). Read the README or npm page of every package that shows no major.
- `@types/node`, which tracks the Node runtime. Move it with the runtime, never alone.

Never take a release younger than one day. pnpm installs a young release by writing `minimumReleaseAgeExclude` into `pnpm-workspace.yaml` without telling you, so check for that key before every commit. For an image, the publish time is the tag's last push, and official images push old tags again, so check the upstream release.

## 2. Research each major against the code

For each major, read the release notes, the migration guide, and the published package, and record the repo's exposure as file:line. Check these:

- A compiler major can drop its JS API. List every importer of the compiler, including lint, docgen, and the repo's own tests, and each tool's peer range.
- A library major can require a compiler major. Order the compiler first.
- A migration guide's recommended entry point can cost bundle size or silently ignore an option. Measure each candidate entry with the repo's real config.
- A validation or schema major can rewrite error text, change query coercion, and change how its static types resolve in generic helpers. Hold the API contract to status, error code, and path. Treat message wording as free text unless a documented example pins it.
- A database client major that changes parameter typing is safe only when every date, boolean, and bigint parameter reaches a typed column or a cast.
- A data store image major can refuse to start on a volume that holds the old version's data.
- A patch can be a security fix whose proof is behavioral. Give it its own check.

When a major's path is still unclear, settle it with a throwaway worktree. Do not ask a question a run can settle.

## 3. Group and order

Never split a peer-locked group across PRs, such as Storybook with its lint plugin, Vitest with its browser packages, or Playwright with its container image. Give a major its own PR when it needs code changes or changes release channel.

Order the stack in these layers, one PR per layer unless a major takes its own:

1. Patches and security fixes.
2. Lint tooling.
3. Test tooling.
4. The app runtime (framework, bundler, UI library, CSS).
5. Library majors that need no new runtime or compiler.
6. The Node runtime.
7. The compiler.
8. Library majors that need the new compiler.
9. Data stores.

## 4. Ask only these

Put each with your recommendation. Decide everything else and record it.

- A data store major that loses local data.
- A dependency asking the package manager to install agent skills or run a build script. Recommend no, and leave it unapproved.
- Holding a major back while its ecosystem catches up. Weigh the time the new version saves against the cost of two toolchains. Record a hold as a tracking issue.

## 5. Plan and deliver

Write the plan with poteto-mode's multi-phase-plan playbook as one issue, per `ai-standard:issue-tracker`. Deliver it with the autopilot-stack playbook, per `ai-standard:deliver-changes`.

- After a restack, prove the merged lockfile with `pnpm install --frozen-lockfile` and `pnpm why` on each upgraded package.
- Run the inventory again before you open each PR, and take a newer patch that is past the release age.
- A lint bump can flag files the plan does not list. Fix them at the root with the replacement API, never a suppression, and record why.
- A Playwright install can delete another version's browsers from its shared cache. Reinstall them in the worktree that reports a missing browser.
- `gh pr edit` can fail with a GraphQL deprecation. Use `gh api -X PATCH repos/<owner>/<repo>/pulls/<n> -F body=@<file>`.

## 6. Verify as if every defect were real

- **Schema-derived corpus.** After a validation or schema major, generate inputs from every contract schema, including inputs that break many fields at once, and compare accept, reject, and error path between base and head. Hand-picked bodies miss most changed paths. A library can cap its error list, so code that searches the list for one error can break only under many errors.
- **Class and server HTML diffs.** For a styling major, screenshots are not enough. Compare every element's `class`, and the server HTML's, at base and head.
- **Break the harness on purpose.** After bumping a test tool, break one assertion and one baseline screenshot. Both must fail.
- **Check which tree each side ran.** Two swapped checkouts produce a convincing report of matching results.
- **Separate the PR's change from the dependency's.** Run head with the removed code restored. If the output matches head, the dependency caused the difference.
- **Probe config hooks at base and head.** Replacing a deprecated hook can bring back a framework default, and a later bump can make an earlier workaround dead.
- **Duplicated toolchains.** A beta can pin its own copy of a bundler. Run `pnpm why` on each toolchain package.
- **Rerun each failed check on the base branch.** A check that also fails there is a plan defect, not a PR defect.

## 7. Clean up stale versions

After each bump, search the repo for the old version string and the library's name in skills, docs, and test messages. Docs that state library behavior go stale with a major, and nothing fails when they do.
