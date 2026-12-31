import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';

const TIDY = join(import.meta.dirname, '../plugins/ai-standard/scripts/tidy/tidy.sh');
const TWO_DAYS_AGO = '2 days ago';

const FAKE_GH = `#!/usr/bin/env bash
case "$*" in
  "pr list --state merged --head squashed "*) echo 1 ;;
  "pr list --state merged "*) echo 0 ;;
  "pr list --state all "*) printf '[{"number":7,"state":"MERGED","body":"Part of #4. Fixes #5.","mergedAt":"2026-01-02T00:00:00Z","headRefName":"merged","mergeCommit":{"oid":"%s"}}]' "$(git rev-parse origin/main)" ;;
  "api graphql "*)
    echo '{"id":"parent","number":4,"body":"","parent":null,"timelineItems":{"nodes":[]},"subIssuesSummary":{"total":2,"completed":1}}'
    echo '{"id":"child","number":5,"body":"","parent":{"id":"parent"},"timelineItems":{"nodes":[]},"subIssuesSummary":{"total":0,"completed":0}}' ;;
  *) echo "$*" >>"$GH_LOG" ;;
esac
`;

function makeRepo(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tidy-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const repo = join(root, 'repo');
  const ghLog = join(root, 'gh.log');
  const env = {
    ...process.env,
    PATH: `${root}/bin:${process.env.PATH}`,
    GH_LOG: ghLog,
    GIT_CONFIG_GLOBAL: '/dev/null',
    XDG_CONFIG_HOME: root,
    ...{ GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: 'a@example.test' },
    ...{ GIT_COMMITTER_NAME: 'a', GIT_COMMITTER_EMAIL: 'a@example.test' },
  };
  const run = (command: string, ...args: string[]) => execFileSync(command, args, { cwd: repo, env, encoding: 'utf8' });
  const git = (...args: string[]) => run('git', ...args);
  const commitFile = (cwd: string, name: string) => {
    writeFileSync(join(cwd, name), `# ${name}\n`, { flag: 'a' });
    git('-C', cwd, 'add', name);
    git('-C', cwd, 'commit', '-qm', name);
  };
  const addWorktree = (branch: string, { isMerged = false, hasWork = true, isOld = true } = {}) => {
    const path = join(repo, '.claude/worktrees', branch);
    git('worktree', 'add', '-q', path, '-b', branch, 'origin/main');
    if (hasWork) commitFile(path, branch);
    if (isMerged) git('merge', '-q', '--no-ff', '-m', `merge ${branch}`, branch);
    if (isOld) execFileSync('touch', ['-d', TWO_DAYS_AGO, join(repo, '.git/worktrees', branch, 'logs/HEAD')]);
    return path;
  };

  mkdirSync(join(root, 'bin'));
  writeFileSync(join(root, 'bin/gh'), FAKE_GH);
  chmodSync(join(root, 'bin/gh'), 0o755);
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', join(root, 'origin.git')]);
  execFileSync('git', ['clone', '-q', join(root, 'origin.git'), repo], { stdio: 'ignore', env });
  git('switch', '-qC', 'main');
  writeFileSync(join(repo, '.gitignore'), '.claude/worktrees/\n');
  commitFile(repo, '.gitignore');
  git('push', '-qu', 'origin', 'main');

  return {
    repo,
    git,
    addWorktree,
    tidy: (...args: string[]) => run(TIDY, ...args),
    localBranches: () => git('for-each-ref', '--format=%(refname:short)', 'refs/heads').split('\n').filter(Boolean).sort(),
    ghChanges: () => (existsSync(ghLog) ? readFileSync(ghLog, 'utf8') : ''),
  };
}

test('removes only finished work, closes its issue and then the parent, and runs the repo step', (t) => {
  const { repo, git, addWorktree, tidy, localBranches, ghChanges } = makeRepo(t);
  const merged = addWorktree('merged', { isMerged: true });
  const squashed = addWorktree('squashed');
  const unmerged = addWorktree('unmerged');
  const fresh = addWorktree('fresh', { hasWork: false, isOld: false });
  const uncommitted = addWorktree('uncommitted', { isMerged: true });
  writeFileSync(join(uncommitted, 'draft'), 'draft');
  const locked = addWorktree('locked', { isMerged: true });
  git('worktree', 'lock', '--reason', 'by hand', locked);
  const abandoned = addWorktree('abandoned', { isMerged: true });
  git('worktree', 'lock', '--reason', 'claude session a (pid 999999999 start 1)', abandoned);
  const startTicks = readFileSync(`/proc/${process.pid}/stat`, 'utf8').replace(/.*\) /, '').split(' ')[19];
  const running = addWorktree('running', { isMerged: true });
  git('worktree', 'lock', '--reason', `claude session a (pid ${process.pid} start ${startTicks})`, running);
  git('push', '-q', 'origin', 'main');
  mkdirSync(join(repo, 'scripts'));
  writeFileSync(join(repo, 'scripts/tidy-extra.sh'), '#!/bin/sh\necho "extra $*"\n');
  chmodSync(join(repo, 'scripts/tidy-extra.sh'), 0o755);

  const everyBranch = localBranches();
  assert.match(tidy('--dry-run'), /would: git worktree remove .*merged[\s\S]*would: close issue #5[\s\S]*would: close issue #4[\s\S]*extra --dry-run/);
  assert.deepEqual(localBranches(), everyBranch);
  assert.equal(ghChanges(), '');

  assert.match(tidy(), /extra \n$/);
  assert.deepEqual(localBranches(), ['fresh', 'locked', 'main', 'running', 'uncommitted', 'unmerged']);
  for (const path of [merged, squashed, abandoned]) assert.ok(!existsSync(path), path);
  for (const path of [unmerged, fresh, uncommitted, locked, running]) assert.ok(existsSync(path), path);
  assert.match(ghChanges(), /^issue close 5 .*\nissue close 4 /);
});
