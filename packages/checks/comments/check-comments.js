#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { CHECKED_EXTENSIONS, findComments } from './find-comments.js';

const { values: options } = parseArgs({
  options: { ignore: { type: 'string', multiple: true, default: [] } },
});

const pathspecs = [
  ...CHECKED_EXTENSIONS.map((extension) => `*.${extension}`),
  ...options.ignore.map((path) => `:(exclude)${path}`),
];
const paths = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...pathspecs], {
  encoding: 'utf8',
  maxBuffer: Infinity,
})
  .split('\0')
  .filter((path) => path !== '' && existsSync(path));

const found = [...new Set(paths)].flatMap((path) =>
  findComments(readFileSync(path, 'utf8'), path.split('.').at(-1)).map(({ line, text }) => `${path}:${line}: ${text}`),
);

for (const comment of found) console.log(comment);
if (found.length > 0) {
  console.error(`${found.length} comments. Say it with a name, a type, a test, or a doc, or delete it.`);
  process.exitCode = 1;
} else {
  console.log(`comments: ${paths.length} files, none`);
}
