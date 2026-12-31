import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

const REPO_ROOT = join(import.meta.dirname, '..');
const HOOK_TEXT_LIMIT = 10_000;

const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const marketplace = readJson(join(REPO_ROOT, '.claude-plugin/marketplace.json'));

function runStartHook(pluginRoot: string, eventName: string): string {
  const { hooks } = readJson(join(pluginRoot, 'hooks/hooks.json'));
  const [{ command }] = hooks[eventName][0].hooks;
  return execFileSync('sh', ['-c', command], {
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PLUGIN_ROOT: pluginRoot },
    input: JSON.stringify({ hook_event_name: eventName }),
  });
}

for (const { name, source } of marketplace.plugins) {
  const pluginRoot = join(REPO_ROOT, source);

  describe(name, () => {
    for (const eventName of ['SessionStart', 'SubagentStart']) {
      test(`${eventName} loads the rules whole, under the heading that repos check for`, () => {
        const { hookSpecificOutput } = JSON.parse(runStartHook(pluginRoot, eventName));
        assert.equal(hookSpecificOutput.hookEventName, eventName);
        assert.ok(hookSpecificOutput.additionalContext.startsWith(`# ${name} rules are loaded\n`));
        assert.ok(hookSpecificOutput.additionalContext.length < HOOK_TEXT_LIMIT);
      });
    }

    test('every skill and linked file it names exists', () => {
      const markdownFiles = readdirSync(pluginRoot, { recursive: true, encoding: 'utf8' }).filter(path => path.endsWith('.md'));
      const namedSkills = markdownFiles.flatMap(path =>
        [...readFileSync(join(pluginRoot, path), 'utf8').matchAll(/(ai-standard[a-z-]*):([a-z-]+)/g)],
      );
      for (const [skillName, owner, skill] of namedSkills)
        assert.ok(existsSync(join(REPO_ROOT, 'plugins', owner!, 'skills', skill!, 'SKILL.md')), skillName);
      for (const path of markdownFiles)
        for (const [, target] of readFileSync(join(pluginRoot, path), 'utf8').matchAll(/\]\((?!http)([^)#]+)\)/g))
          assert.ok(existsSync(join(pluginRoot, path, '..', target!)), `${path} links ${target}`);
    });
  });
}
