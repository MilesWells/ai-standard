import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { importFromProject, projectRequire } from './import-from-project.mjs';

const { values, positionals: classes } = parseArgs({ allowPositionals: true, options: { theme: { type: 'string' } } });
const { compile } = await importFromProject('tailwindcss');
const tailwindFolder = dirname(projectRequire.resolve('tailwindcss/package.json'));

function stylesheetPath(id, base) {
  if (id === 'tailwindcss') return join(tailwindFolder, 'index.css');
  if (id.startsWith('tailwindcss/')) return join(tailwindFolder, id.slice('tailwindcss/'.length));
  return resolve(base, id);
}

async function loadStylesheet(id, base) {
  const path = stylesheetPath(id, base);
  return { path, base: dirname(path), content: await readFile(path, 'utf8') };
}

const input = [
  '@import "tailwindcss/theme.css" layer(theme);',
  '@import "tailwindcss/utilities.css" layer(utilities);',
  values.theme ? `@import "${resolve(values.theme)}";` : '',
].join('\n');
const compiler = await compile(input, { base: process.cwd(), loadStylesheet });
const output = compiler.build(classes);
const start = output.indexOf('@layer utilities {');

console.log(start === -1 ? 'no class is a utility' : output.slice(start, output.indexOf('\n}\n', start) + 2));
