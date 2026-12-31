import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const CHECK_COMMENTS = join(import.meta.dirname, '../comments/check-comments.js');

test('fails with the place of each comment, and skips ignored folders', (t) => {
  const repo = mkdtempSync(join(tmpdir(), 'check-comments-'));
  t.after(() => rmSync(repo, { recursive: true }));
  execFileSync('git', ['init', '-q'], { cwd: repo });
  mkdirSync(join(repo, 'vendor'));
  writeFileSync(join(repo, 'a.sh'), 'echo a\n# b\n');
  writeFileSync(join(repo, 'vendor/c.sh'), '# d\n');
  const check = (...args: string[]) => spawnSync(process.execPath, [CHECK_COMMENTS, ...args], { cwd: repo, encoding: 'utf8' });

  const failed = check('--ignore', 'vendor');
  assert.equal(failed.stdout, 'a.sh:2: # b\n');
  assert.equal(failed.status, 1);
  assert.equal(check('--ignore', 'vendor', '--ignore', 'a.sh').status, 0);
});
