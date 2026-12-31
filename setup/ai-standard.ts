#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import * as github from './github.ts';
import { defaultBase, inspectCommit, inspectFolder, readGitState, tryRun, type GitState } from './inspect-repo.ts';
import { makePlan, type FileChange, type Plan } from './make-plan.ts';
import { findPluginNeeds, installPlugins, type PluginNeeds } from './plugins.ts';
import { PACKS, STANDARD_ROOT, checksPackageSpec, homeRelative } from './standard.ts';

const ADOPTION_BRANCH = 'chore/adopt-ai-standard';
const COMMIT_MESSAGE = 'chore: load the coding and process rules from ai-standard';
const PINNED_CHECKS = /(github:[\w.-]+\/[\w.-]+#)checks-v\d+\.\d+\.\d+/g;
const LOCKFILES = ['pnpm-lock.yaml', 'package-lock.json', 'yarn.lock'];

const USAGE = `usage: ai-standard.ts setup [repo] [--apply] [--base <ref>] [--pack <name>]... [--without-pack <name>]...
       ai-standard.ts upgrade [repo]

setup    Prints what it would change. With --apply, it writes the files on the branch ${ADOPTION_BRANCH},
         installs the plugins, adds the missing labels, and files an issue for each gap.
upgrade  Moves the pinned checks to the latest version.

packs    ${PACKS.join(', ')}`;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const packName = (name: string) => {
  const pack = name.startsWith('ai-standard-') ? name : `ai-standard-${name}`;
  return PACKS.includes(pack) ? pack : fail(`unknown pack ${name}\n\n${USAGE}`);
};

function printPlan({ plugins, fileChanges, labels, gaps }: Plan, needs: PluginNeeds, repo: GitState | null) {
  const print = (title: string, lines: string[]) => {
    console.log(`\n${title}${lines.length > 0 ? '' : ': none'}`);
    for (const line of lines) console.log(`  ${line}`);
  };
  print('Plugins the repo will use', plugins);
  print('Plugins to install on this machine', [
    ...(needs.needsMarketplace ? ['the ai-standard marketplace'] : []),
    ...needs.missing.map(({ id }) => id),
  ]);
  print('Files to write', fileChanges.map(({ path }) => path));
  if (repo?.gitHubRepo) print(`Labels to add to ${repo.gitHubRepo}`, labels.map(({ name }) => name));
  print(repo?.gitHubRepo ? `Issues to file in ${repo.gitHubRepo}` : 'Gaps to fix (no GitHub remote, so no issues)', gaps.map(({ title }) => title));
}

function writeFiles(folder: string, fileChanges: FileChange[]) {
  for (const { path, content } of fileChanges) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), content);
  }
}

function makeAdoptionWorktree({ root }: GitState, base: string) {
  const mainCheckout = dirname(tryRun('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], root)!);
  const worktree = join(mainCheckout, '.claude/worktrees/adopt-ai-standard');
  if (existsSync(worktree)) fail(`${worktree} already exists. Finish or remove that adoption first.`);
  if (tryRun('git', ['rev-parse', '--verify', ADOPTION_BRANCH], root) !== null)
    fail(`The branch ${ADOPTION_BRANCH} already exists. Merge or delete it first.`);
  execFileSync('git', ['worktree', 'add', '-q', '--no-track', '-b', ADOPTION_BRANCH, worktree, base], { cwd: root });
  return worktree;
}

function applyFiles(plan: Plan, needs: PluginNeeds, folder: string, repo: GitState | null, base: string) {
  if (!repo?.hasCommits) {
    if (repo === null) execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: folder });
    writeFiles(folder, plan.fileChanges);
    installPlugins(needs, folder);
    return console.log(`\nWrote the files in ${folder}. They are not committed, because the repo has no commits yet.`);
  }
  if (plan.fileChanges.length === 0) return installPlugins(needs, repo.root);
  const worktree = makeAdoptionWorktree(repo, base);
  writeFiles(worktree, plan.fileChanges);
  installPlugins(needs, worktree);
  execFileSync('git', ['add', '--', ...plan.fileChanges.map(({ path }) => path)], { cwd: worktree });
  execFileSync('git', ['commit', '-qm', COMMIT_MESSAGE], { cwd: worktree });
  console.log(`\nCommitted the files on ${ADOPTION_BRANCH} in ${worktree}. Review them, then push and open a pull request.`);
}

function applyToGitHub({ labels, gaps }: Plan, gitHubRepo: string, filedParentNumber: number | null) {
  for (const label of labels) {
    github.createLabel(gitHubRepo, label);
    console.log(`label ${label.name}`);
  }
  if (gaps.length === 0) return;
  const parentNumber = filedParentNumber ?? github.createParentIssue(gitHubRepo).number;
  for (const gap of gaps) console.log(`issue ${github.createGapIssue(gitHubRepo, parentNumber, gap).url}`);
}

function setup(folder: string, options: { apply: boolean; base?: string; packs: string[]; withoutPacks: string[] }) {
  const repo = readGitState(folder);
  const base = options.base ?? (repo?.hasCommits ? defaultBase(repo) : 'HEAD');
  const facts = repo?.hasCommits ? inspectCommit(repo, base) : inspectFolder(folder, repo?.name ?? folder.split('/').at(-1)!);
  const packs = PACKS.filter(
    (pack) => (facts.packs.includes(pack) || options.packs.includes(pack)) && !options.withoutPacks.includes(pack),
  );
  const gitHubRepo = repo?.gitHubRepo ?? null;
  const filedIssues = gitHubRepo ? github.readFiledIssues(gitHubRepo) : { parentNumber: null, gapIds: [] };
  const plan = makePlan({
    facts,
    packs,
    existingLabels: gitHubRepo ? github.readLabels(gitHubRepo) : [],
    filedIssues,
    checksSpec: checksPackageSpec(),
    tidyCommand: homeRelative(join(STANDARD_ROOT, 'plugins/ai-standard/scripts/tidy/tidy.sh')),
    setupCommand: `${homeRelative(join(STANDARD_ROOT, 'setup/ai-standard.ts'))} setup`,
  });
  const needs = findPluginNeeds(plan.plugins, folder);

  console.log(`${facts.name}${repo?.hasCommits ? `, from ${base}` : ''}`);
  printPlan(plan, needs, repo);
  if (!options.apply) {
    console.log('\nNothing was changed. Add --apply to do this.');
    if (needs.needsMarketplace || needs.missing.length > 0) process.exitCode = 1;
    return;
  }
  applyFiles(plan, needs, folder, repo, base);
  if (gitHubRepo) applyToGitHub(plan, gitHubRepo, filedIssues.parentNumber);
  else for (const { title, body } of plan.gaps) console.log(`\n# ${title}\n\n${body}`);
}

function upgrade(folder: string) {
  const root = readGitState(folder)?.root ?? fail(`${folder} is not a git repo`);
  const latestTag = /#(checks-v[\d.]+)/.exec(checksPackageSpec() ?? '')?.[1] ?? fail('ai-standard has no checks-v* tag to upgrade to');
  const paths = (tryRun('git', ['grep', '-lE', '#checks-v[0-9]'], root) ?? '').split('\n').filter((path) => path !== '' && !LOCKFILES.includes(path));
  const changed = paths.filter((path) => {
    const before = readFileSync(join(root, path), 'utf8');
    const after = before.replace(PINNED_CHECKS, `$1${latestTag}`);
    if (after !== before) writeFileSync(join(root, path), after);
    return after !== before;
  });
  if (changed.length === 0) return console.log(`The checks are already at ${latestTag}, or the repo does not use them.`);
  console.log(`Moved the checks to ${latestTag} in ${changed.join(', ')}.`);
  if (existsSync(join(root, 'pnpm-lock.yaml'))) execFileSync('pnpm', ['install', '--no-frozen-lockfile'], { cwd: root, stdio: 'inherit' });
  console.log("Run the repo's checks, and fix what the new version finds.");
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    apply: { type: 'boolean', default: false },
    base: { type: 'string' },
    pack: { type: 'string', multiple: true, default: [] },
    'without-pack': { type: 'string', multiple: true, default: [] },
    help: { type: 'boolean', default: false },
  },
});
const [command, repoPath = '.'] = positionals;
const folder = resolve(repoPath);

if (values.help) console.log(USAGE);
else if (!existsSync(folder)) fail(`${folder} does not exist`);
else if (command === 'setup')
  setup(folder, {
    apply: values.apply,
    base: values.base,
    packs: values.pack.map(packName),
    withoutPacks: values['without-pack'].map(packName),
  });
else if (command === 'upgrade') upgrade(folder);
else fail(USAGE);
