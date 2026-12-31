# ai-standard

Coding and process standards for Claude Code, kept in one place and shared by every repo that opts in.

The repo is a Claude Code plugin marketplace that loads from a local clone. Its rules load into every session and subagent of a repo that enables it. An edit here reaches each of those repos at its next session, or at `/reload-plugins`.

## Set up a machine

You need [Claude Code](https://code.claude.com), Node 24 or later, pnpm, and `gh`.

1. Clone this repo to `~/code/ai-standard`, and run `pnpm install` in it.
2. Add the marketplace to `~/.claude/settings.json`:

   ```json
   {
     "extraKnownMarketplaces": {
       "ai-standard": { "source": { "source": "directory", "path": "~/code/ai-standard" } }
     }
   }
   ```

3. Install the two plugins that the core rules use:

   ```sh
   claude plugin marketplace add michael-denyer/pstack-claude
   claude plugin install pstack@pstack-claude
   claude plugin install mattpocock-skills@claude-plugins-official
   ```

Repos call `tidy` by the path `~/code/ai-standard`, so keep the clone there.

## Add the standards to a repo

```sh
~/code/ai-standard/setup/ai-standard.ts setup <repo>           # print the plan
~/code/ai-standard/setup/ai-standard.ts setup <repo> --apply   # do it
```

The plan starts from `origin`'s default branch. Use `--base` for another one. Setup finds the technology packs from the repo's dependencies. Use `--pack` and `--without-pack` to change the choice.

With `--apply`, setup does the following:

1. It writes `.claude/settings.json`, a **Standards** section in `CLAUDE.md`, two lines in `.gitignore`, and a `tidy` script when the repo has a `package.json`. It commits them on the branch `chore/adopt-ai-standard`, in a worktree. It does not push.
2. It installs any plugin that the repo's packs need.
3. It adds the GitHub labels that the process uses and the repo lacks.
4. It files one parent issue, with a sub-issue for each thing that needs a code change, such as a missing verification skill or a lint rule that is off.

You can run it again at any time. It never files an issue twice, even after you close it. A repo with no commits gets the files uncommitted, and a repo with no GitHub remote gets its issues printed.

## What is in it

| Plugin | Holds |
| --- | --- |
| `ai-standard` | Naming, comments, tests, decisions, verification, and nits. Skills for delivery, issues, domain docs, and dependency upgrades. The `tidy` script. |
| `ai-standard-typescript` | Type rules, and where logic lives |
| `ai-standard-react` | How to shape components, forms, and stories |
| `ai-standard-react-aria` | How to wire react-aria hooks |
| `ai-standard-tailwind` | Classes and `tv()` recipes, with scripts that show which class wins |
| `ai-standard-svelte` | How to shape Svelte 5 components |
| `ai-standard-godot` | GDScript, scenes, and tests |

`packages/checks` holds the rules that a machine can check: ESLint rules, and `check-comments` for shell, Python, GDScript, and SQL.

## How changes reach a repo

| Part | Reaches a repo |
| --- | --- |
| Rules, skills, and `tidy` | At once, when this clone's checked-out branch changes |
| `packages/checks` | When the repo runs `ai-standard.ts upgrade`, because a stricter rule can fail a build |

To release the checks, raise the version in `packages/checks/package.json`, then tag the merge commit `checks-v<version>` and push the tag.

A repo's own `CLAUDE.md` wins over these rules, so a repo states an exception there.
