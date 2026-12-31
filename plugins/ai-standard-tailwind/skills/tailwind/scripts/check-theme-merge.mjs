import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { importFromProject } from './import-from-project.mjs';

const { values } = parseArgs({ options: { theme: { type: 'string' }, config: { type: 'string', default: '{}' } } });
const { extendTailwindMerge } = await importFromProject('tailwind-merge');
const merge = extendTailwindMerge(JSON.parse(values.config));

const EXPECTED_MERGES = {
  color: (name) => [
    [`text-red-500 text-${name}`, `text-${name}`],
    [`text-sm text-${name}`, `text-sm text-${name}`],
    [`bg-red-500 bg-${name}`, `bg-${name}`],
  ],
  radius: (name) => [
    [`rounded-md rounded-${name}`, `rounded-${name}`],
    [`rounded-${name} rounded-lg`, 'rounded-lg'],
  ],
  shadow: (name) => [
    [`shadow-sm shadow-${name}`, `shadow-${name}`],
    [`shadow-${name} shadow-red-500`, `shadow-${name} shadow-red-500`],
  ],
};

const themeBlocks = [...readFileSync(values.theme, 'utf8').matchAll(/@theme[^{]*\{([^}]*)\}/g)].map(([, block]) => block);
const tokens = themeBlocks.flatMap((block) => [...block.matchAll(/--(color|radius|shadow)-([\w-]+?)\s*:/g)]);
const failures = tokens
  .flatMap(([, namespace, name]) => EXPECTED_MERGES[namespace](name))
  .map(([input, expected]) => ({ input, expected, actual: merge(input) }))
  .filter(({ expected, actual }) => actual !== expected);

for (const { input, expected, actual } of failures) console.log(`${input}  ->  ${actual}  (want ${expected})`);
if (failures.length > 0) process.exitCode = 1;
else console.log(`${tokens.length} theme tokens merge like built-in values`);
