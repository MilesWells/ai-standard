import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findComments } from '../comments/find-comments.js';

const commentLines = (source: string, extension: string) =>
  findComments(source, extension).map(({ line }: { line: number }) => line);

const CASES: { title: string; extension: string; source: string; lines: number[] }[] = [
  { title: 'shell: whole-line and trailing comments', extension: 'sh', source: 'a=1 # one\n  # two\n', lines: [1, 2] },
  { title: 'shell: a shebang is a comment only below line 1', extension: 'sh', source: '#!/bin/sh\n#!/bin/sh\n', lines: [2] },
  { title: 'shell: shellcheck directives', extension: 'sh', source: '# shellcheck disable=SC2086\necho $a\n', lines: [] },
  { title: 'shell: a hash inside a word, a length, and a count', extension: 'sh', source: 'echo a#b ${#list} $# ${a#* }\n', lines: [] },
  { title: 'shell: a hash inside quotes', extension: 'sh', source: `echo "a # b" 'c # d'\n`, lines: [] },
  { title: 'shell: quotes nested in a substitution', extension: 'sh', source: 'x="$(f "a # b") # c"\n# d\n', lines: [2] },
  { title: 'shell: a comment inside a substitution', extension: 'sh', source: 'x="$(\n  # a\n  f\n)"\n', lines: [2] },
  { title: 'shell: a heredoc body is text, and the lines after it are not', extension: 'sh', source: 'cat <<"E" >f\n# text\nE\n# a\n', lines: [4] },
  { title: 'shell: a tab-stripped heredoc', extension: 'sh', source: 'cat <<-E\n\t# text\n\tE\n# a\n', lines: [4] },
  { title: 'shell: a here-string opens no heredoc', extension: 'sh', source: 'grep a <<<"$b"\n# a\n', lines: [2] },
  { title: 'shell: a case pattern closes no substitution', extension: 'sh', source: 'case $a in\n  b) c ;; # d\nesac\n', lines: [2] },
  { title: 'python: comments and docstrings', extension: 'py', source: '"""Module."""\ndef f():\n    r"""Doc."""\n    return 1  # one\n', lines: [1, 3, 4] },
  { title: 'python: strings that are values', extension: 'py', source: 'a = """x\n# y\n"""\nf(\n    "b",\n    "# c"\n)\n', lines: [] },
  { title: 'python: a string continued from the line above', extension: 'py', source: 'a = \\\n    "b"\n', lines: [] },
  { title: 'python: tool directives', extension: 'py', source: 'import a  # noqa: F401\nb = c  # type: ignore\n', lines: [] },
  { title: 'gdscript: comments, but not regions or lint directives', extension: 'gd', source: '#region a\n# gdlint: disable=x\n## doc\nvar a = "#fff"\n#endregion\n', lines: [3] },
  { title: 'sql: line and block comments, also inside a function body', extension: 'sql', source: 'select 1; -- a\nas $$\n  -- b\n  /* c\n  */\n$$;\n', lines: [1, 3, 4] },
  { title: 'sql: dashes inside quotes', extension: 'sql', source: `select '-- a', "b--c", 'it''s -- d', e'\\' -- f';\n`, lines: [] },
];

for (const { title, extension, source, lines } of CASES)
  test(title, () => assert.deepEqual(commentLines(source, extension), lines));
