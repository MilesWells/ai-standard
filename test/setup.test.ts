import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { addStandardsSection, enablePlugins, ignoreClaudeFiles } from '../setup/repo-files.ts';

const SETUP = join(import.meta.dirname, '../setup/ai-standard.ts');

const FAKE_GH = `#!/usr/bin/env node
const { readFileSync, writeFileSync } = require('node:fs');
const path = process.env.FAKE_GITHUB;
const state = JSON.parse(readFileSync(path, 'utf8'));
const args = process.argv.slice(2);
const option = (name) => args[args.indexOf(name) + 1];
const [group, action] = args;
if (group === 'label' && action === 'list') console.log(JSON.stringify(state.labels.map((name) => ({ name }))));
else if (group === 'label') state.labels.push(args[2]);
else if (group === 'issue' && action === 'list') console.log(JSON.stringify(state.issues));
else if (group === 'issue') {
  const number = state.issues.length + 1;
  state.issues.push({ number, title: option('--title'), body: readFileSync(0, 'utf8') });
  console.log('https://github.com/owner/demo/issues/' + number);
} else if (args.includes('POST')) state.subIssues.push([args[3], args[5]]);
else console.log(1000 + Number(args[1].split('/').at(-1)));
writeFileSync(path, JSON.stringify(state));
`;

const FAKE_CLAUDE = `#!/usr/bin/env node
const { appendFileSync } = require('node:fs');
const args = process.argv.slice(3);
if (args.join(' ') === 'marketplace list --json') console.log('[{"name":"ai-standard"}]');
else if (args[0] === 'list') console.log('[{"id":"pstack@pstack-claude"},{"id":"mattpocock-skills@claude-plugins-official"}]');
else appendFileSync(process.env.CLAUDE_LOG, args.join(' ') + '\\n');
`;

function makeSandbox(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'setup-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const repo = join(root, 'demo');
  mkdirSync(join(root, 'bin'));
  mkdirSync(repo);
  for (const [name, source] of [['gh', FAKE_GH], ['claude', FAKE_CLAUDE]] as const) {
    writeFileSync(join(root, 'bin', name), source);
    chmodSync(join(root, 'bin', name), 0o755);
  }
  writeFileSync(join(root, 'github.json'), JSON.stringify({ labels: ['bug', 'Enhancement'], issues: [], subIssues: [] }));
  const env = {
    ...process.env,
    PATH: `${root}/bin:${process.env.PATH}`,
    FAKE_GITHUB: join(root, 'github.json'),
    CLAUDE_LOG: join(root, 'claude.log'),
    GIT_CONFIG_GLOBAL: '/dev/null',
    ...{ GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: 'a@example.test' },
    ...{ GIT_COMMITTER_NAME: 'a', GIT_COMMITTER_EMAIL: 'a@example.test' },
  };
  const git = (...args: string[]) => execFileSync('git', args, { cwd: repo, env, encoding: 'utf8' });
  return {
    repo,
    git,
    write: (path: string, content: string) => {
      mkdirSync(dirname(join(repo, path)), { recursive: true });
      writeFileSync(join(repo, path), content);
    },
    setup: (...args: string[]) => {
      const { status, stdout, stderr } = spawnSync(SETUP, ['setup', repo, ...args], { env, encoding: 'utf8' });
      return { status, stdout, stderr };
    },
    gitHub: () => JSON.parse(readFileSync(join(root, 'github.json'), 'utf8')),
    claudeLog: () => (existsSync(join(root, 'claude.log')) ? readFileSync(join(root, 'claude.log'), 'utf8') : ''),
  };
}

function makeSvelteRepo(t: TestContext) {
  const sandbox = makeSandbox(t);
  const { git, write } = sandbox;
  write('package.json', '{\n\t"name": "demo",\n\t"devDependencies": { "svelte": "5", "typescript": "6" }\n}\n');
  write('CLAUDE.md', '# Demo\n\nA demo.\n\n## Commands\n\n- `pnpm dev`\n');
  write('GLOSSARY.md', '# Demo\n');
  write('.claude/skills/verify/SKILL.md', '---\nname: verify\n---\n');
  write('scripts/run.sh', 'echo a\n# why\n');
  git('init', '-q', '-b', 'main');
  git('remote', 'add', 'origin', 'git@github.com:owner/demo.git');
  git('add', '-A');
  git('commit', '-qm', 'first');
  write('draft', 'uncommitted');
  return sandbox;
}

test('a preview changes nothing, and exits 1 while a required plugin is missing', (t) => {
  const { repo, git, setup, gitHub, claudeLog } = makeSvelteRepo(t);
  const gitHubBefore = gitHub();
  const { status, stdout } = setup();
  assert.equal(status, 1);
  assert.match(stdout, /svelte@svelte/);
  assert.deepEqual(gitHub(), gitHubBefore);
  assert.equal(claudeLog(), '');
  assert.equal(git('branch', '--format=%(refname:short)'), 'main\n');
  assert.ok(!existsSync(join(repo, '.claude/settings.json')));
});

test('apply commits the files on a branch, then installs plugins, labels, and one sub-issue per gap', (t) => {
  const { repo, git, setup, gitHub, claudeLog } = makeSvelteRepo(t);
  const { status, stderr } = setup('--apply');
  assert.equal(status, 0, stderr);

  assert.equal(git('status', '--porcelain'), '?? draft\n?? .claude/worktrees/\n'.split('\n').sort().join('\n').trim() + '\n');
  const onBranch = (path: string) => git('show', `chore/adopt-ai-standard:${path}`);
  assert.deepEqual(Object.keys(JSON.parse(onBranch('.claude/settings.json')).enabledPlugins), [
    'ai-standard@ai-standard',
    'ai-standard-typescript@ai-standard',
    'ai-standard-svelte@ai-standard',
  ]);
  assert.match(onBranch('CLAUDE.md'), /^# Demo\n\nA demo\.\n\n## Standards\n[\s\S]*`ai-standard-svelte`[\s\S]*\n\n## Commands\n/);
  assert.match(onBranch('package.json'), /^\{\n\t"name"[\s\S]*"tidy": ".*tidy\.sh"/);
  assert.match(claudeLog(), /install svelte@svelte --scope project/);

  const { labels, issues, subIssues } = gitHub();
  assert.equal(labels.length, 12);
  assert.deepEqual(
    issues.map(({ title }: { title: string }) => title),
    ['Adopt ai-standard', 'Set up automated tests', 'Turn on the shared lint rules', 'Check shell, Python, GDScript, and SQL for comments'],
  );
  assert.match(issues[3].body, /`\.sh`: 1/);
  assert.deepEqual(subIssues, [2, 3, 4].map((number) => ['repos/owner/demo/issues/1/sub_issues', `sub_issue_id=${1000 + number}`]));

  git('merge', '-q', 'chore/adopt-ai-standard');
  const again = setup('--apply');
  assert.equal(again.status, 0, again.stderr);
  assert.match(again.stdout, /Files to write: none/);
  assert.deepEqual(gitHub(), { labels, issues, subIssues });
  assert.ok(existsSync(join(repo, 'draft')));
});

test('an empty folder becomes a repo with only the standards, and prints its gaps', (t) => {
  const { repo, setup, gitHub } = makeSandbox(t);
  const { status, stdout, stderr } = setup('--apply', '--pack', 'godot');
  assert.equal(status, 0, stderr);
  assert.ok(existsSync(join(repo, '.git')));
  assert.match(readFileSync(join(repo, 'CLAUDE.md'), 'utf8'), /^# demo\n\n## Standards\n[\s\S]*`ai-standard-godot`/);
  assert.match(stdout, /# Write the first glossary/);
  assert.doesNotMatch(stdout, /# Set up automated tests/);
  assert.deepEqual(gitHub().issues, []);
});

test('editing a file again changes nothing, and keeps what the repo wrote', () => {
  const options = { repoName: 'demo', plugins: ['ai-standard', 'ai-standard-godot'], setupCommand: 'setup' };
  const claudeMd = addStandardsSection('# Demo\n\nText.\n\n### Deep\n\nMore.\n', options);
  assert.match(claudeMd, /^# Demo\n\nText\.\n\n## Standards\n[\s\S]*\n\n### Deep\n\nMore\.\n$/);
  assert.equal(addStandardsSection(claudeMd, options), claudeMd);
  const settings = enablePlugins('{\n\t"env": {}\n}\n', options.plugins);
  assert.equal(enablePlugins(settings, options.plugins), settings);
  assert.match(settings, /^\{\n\t"env"/);
  assert.equal(ignoreClaudeFiles(ignoreClaudeFiles('dist')), 'dist\n.claude/worktrees/\n.claude/settings.local.json\n');
});
