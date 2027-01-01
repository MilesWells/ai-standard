import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const REPO_ROOT = join(import.meta.dirname, '..');
const SCRIPTS = join(REPO_ROOT, 'plugins/ai-standard-tailwind/skills/tailwind/scripts');

const runScript = (name: string, ...args: string[]) =>
  spawnSync(process.execPath, [join(SCRIPTS, name), ...args], { cwd: REPO_ROOT, encoding: 'utf8' });

test('trace marks the class that the caller overrides, also in a slot', () => {
  const recipe = runScript('trace.mjs', '{"base":"p-2 text-sm"}', '{"className":"p-4"}');
  assert.equal(recipe.stdout, 'removed  p-2\nkept     text-sm\nkept     p-4\n\nresult: text-sm p-4\n', recipe.stderr);
  const slot = runScript('trace.mjs', '{"slots":{"root":"p-2"}}', '--slot', 'root', '--slot-props', '{"className":"p-4"}');
  assert.equal(slot.stdout, 'removed  p-2\nkept     p-4\n\nresult: p-4\n', slot.stderr);
});

test('compile-classes and check-theme-merge read the theme', (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'theme-'));
  t.after(() => rmSync(folder, { recursive: true }));
  const theme = join(folder, 'theme.css');
  writeFileSync(theme, '@theme {\n  @keyframes fade {\n    from { opacity: 0; }\n  }\n  --color-ink: #111;\n  --radius-card: 12px;\n  --shadow-card: 0 1px 2px #000;\n}\n');

  const compiled = runScript('compile-classes.mjs', '--theme', theme, 'rounded-card', 'text-missing');
  assert.match(compiled.stdout, /\.rounded-card \{\s+border-radius: var\(--radius-card\)/, compiled.stderr);
  assert.doesNotMatch(compiled.stdout, /missing/);

  const unconfigured = runScript('check-theme-merge.mjs', '--theme', theme);
  assert.equal(unconfigured.status, 1);
  assert.match(unconfigured.stdout, /rounded-md rounded-card/);
  const config = '{"extend":{"theme":{"radius":["card"],"shadow":["card"]}}}';
  assert.equal(runScript('check-theme-merge.mjs', '--theme', theme, '--config', config).stdout, '3 theme tokens merge like built-in values\n');
});
