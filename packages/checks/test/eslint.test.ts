import css from '@eslint/css';
import { ESLint } from 'eslint';
import svelte from 'eslint-plugin-svelte';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import tseslint from 'typescript-eslint';
import standard from '../eslint/index.js';
import typeRules from '../eslint/type-rules.js';

const eslint = new ESLint({
  overrideConfigFile: true,
  cwd: tmpdir(),
  overrideConfig: [
    ...svelte.configs.base,
    { files: ['**/*.{ts,tsx}'], languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } } },
    { files: ['**/*.css'], plugins: { css }, language: 'css/css' },
    { files: ['**/*.{js,ts,tsx,svelte,css}'], plugins: { standard }, rules: { 'standard/no-comments': 'error' } },
    { files: ['**/*.tsx'], rules: { 'standard/one-component-per-file': 'error' } },
  ],
});

async function reportedLines(source: string, fileName: string) {
  const [result] = await eslint.lintText(source, { filePath: join(tmpdir(), fileName) });
  return result!.messages.map(({ ruleId, line }) => `${ruleId}:${line}`);
}

test('no-comments reports script, markup, and style comments', async () => {
  assert.deepEqual(await reportedLines('/** Doc. */\nlet a = 1; // one\n', 'a.ts'), ['standard/no-comments:1', 'standard/no-comments:2']);
  assert.deepEqual(await reportedLines('/* a */\na { color: red; }\n', 'a.css'), ['standard/no-comments:1']);
  assert.deepEqual(
    await reportedLines('<!-- a -->\n<p>b</p>\n<style>\n  /* c */\n  p { content: "/* d */"; }\n</style>\n', 'a.svelte'),
    ['standard/no-comments:1', 'standard/no-comments:4'],
  );
});

test('no-comments allows a shebang and a bare tool directive, but not one with an explanation', async () => {
  assert.deepEqual(await reportedLines('#!/usr/bin/env node\nlet a = 1;\n', 'a.ts'), []);
  assert.deepEqual(await reportedLines('// @ts-expect-error\nlet a = 1;\n', 'a.ts'), []);
  assert.deepEqual(await reportedLines('// @ts-expect-error -- because\nlet a = 1;\n', 'a.ts'), ['standard/no-comments:1']);
});

test('one-component-per-file reports the second component, not a helper', async () => {
  assert.deepEqual(await reportedLines('const read = () => 1;\nexport const A = () => <p />;\nfunction B() { return <p />; }\n', 'a.tsx'), [
    'standard/one-component-per-file:3',
  ]);
});

test('component-has-stories reports a component with no stories beside it', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'stories-'));
  t.after(() => rmSync(folder, { recursive: true }));
  for (const name of ['A.tsx', 'A.stories.tsx', 'B.tsx']) writeFileSync(join(folder, name), 'export {};\n');
  const linter = new ESLint({
    overrideConfigFile: true,
    cwd: folder,
    overrideConfig: { files: ['**/*.tsx'], plugins: { standard }, rules: { 'standard/component-has-stories': 'error' } },
  });
  const results = await linter.lintFiles(['A.tsx', 'B.tsx']);
  assert.deepEqual(results.map(({ messages }) => messages.map(({ message }) => message)), [
    [],
    ['Add B.stories.tsx beside this component, with a story for each state it shows.'],
  ]);
});

test('every type rule exists in the typescript-eslint version this package is tested with', () => {
  const known = Object.keys(tseslint.plugin.rules ?? {});
  for (const rule of Object.keys(typeRules)) assert.ok(known.includes(rule.replace('@typescript-eslint/', '')), rule);
});
