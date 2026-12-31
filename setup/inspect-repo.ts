import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join } from 'node:path';
import { CHECKED_EXTENSIONS, findComments } from '../packages/checks/comments/find-comments.js';
import { CORE_PLUGIN, MARKETPLACE, PACKS } from './standard.ts';

export type RepoFacts = {
  name: string;
  packs: string[];
  files: Record<'settings' | 'claudeMd' | 'packageJson' | 'gitignore', string | undefined>;
  hasCode: boolean;
  hasGlossary: boolean;
  hasVerifySkill: boolean;
  hasTests: boolean;
  lintConfig: string;
  usesCommentCheck: boolean;
  commentCounts: Record<string, number>;
};

export type GitState = { root: string; name: string; hasCommits: boolean; gitHubRepo: string | null };

const PACK_DEPENDENCIES: Record<string, string[]> = {
  'ai-standard-typescript': ['typescript'],
  'ai-standard-react': ['react'],
  'ai-standard-react-aria': ['react-aria', 'react-stately'],
  'ai-standard-tailwind': ['tailwindcss'],
  'ai-standard-svelte': ['svelte'],
};
const LINTED_EXTENSIONS = ['js', 'mjs', 'ts', 'tsx', 'jsx', 'svelte'];
const VENDORED_FOLDERS = ['node_modules', 'addons', 'vendor', '.git', 'worktrees'];
const FACT_FILES = {
  settings: '.claude/settings.json',
  claudeMd: 'CLAUDE.md',
  packageJson: 'package.json',
  gitignore: '.gitignore',
};

export function tryRun(command: string, args: string[], cwd: string) {
  try {
    return execFileSync(command, args, { cwd, encoding: 'utf8', maxBuffer: Infinity, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

export function readGitState(folder: string): GitState | null {
  const root = tryRun('git', ['rev-parse', '--show-toplevel'], folder);
  if (root === null) return null;
  const mainCheckout = dirname(tryRun('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], root)!);
  const remote = tryRun('git', ['remote', 'get-url', 'origin'], root) ?? '';
  return {
    root,
    name: basename(mainCheckout),
    hasCommits: tryRun('git', ['rev-parse', '--verify', 'HEAD'], root) !== null,
    gitHubRepo: /github\.com[:/](.+?)(?:\.git)?$/.exec(remote)?.[1] ?? null,
  };
}

export function defaultBase({ root }: GitState) {
  const candidates = [tryRun('git', ['rev-parse', '--abbrev-ref', 'origin/HEAD'], root), 'origin/main', 'main', 'HEAD'];
  return candidates.find((ref) => ref !== null && tryRun('git', ['rev-parse', '--verify', `${ref}^{commit}`], root) !== null)!;
}

function listFiles(folder: string, prefix = ''): string[] {
  return readdirSync(join(folder, prefix), { withFileTypes: true }).flatMap((entry) => {
    if (VENDORED_FOLDERS.includes(entry.name)) return [];
    const path = join(prefix, entry.name);
    if (entry.isDirectory()) return listFiles(folder, path);
    return entry.isFile() ? [path] : [];
  });
}

function readIfPresent(path: string) {
  return existsSync(path) ? readFileSync(path, 'utf8') : undefined;
}

function detectPacks(folder: string, paths: string[]) {
  const dependencyNames = paths
    .filter((path) => basename(path) === 'package.json')
    .flatMap((path) => {
      const { dependencies, devDependencies } = JSON.parse(readFileSync(join(folder, path), 'utf8'));
      return Object.keys({ ...dependencies, ...devDependencies });
    });
  const usesPackage = (pack: string) => PACK_DEPENDENCIES[pack]?.some((name) => dependencyNames.includes(name));
  const isGodotProject = paths.some((path) => basename(path) === 'project.godot');
  return PACKS.filter((pack) => (pack === 'ai-standard-godot' ? isGodotProject : usesPackage(pack)));
}

function countComments(folder: string, paths: string[]) {
  const counts: Record<string, number> = {};
  for (const path of paths) {
    const extension = extname(path).slice(1);
    if (!CHECKED_EXTENSIONS.includes(extension)) continue;
    const { length } = findComments(readFileSync(join(folder, path), 'utf8'), extension);
    if (length > 0) counts[extension] = (counts[extension] ?? 0) + length;
  }
  return counts;
}

export function inspectFolder(folder: string, name: string): RepoFacts {
  const paths = listFiles(folder);
  const files = Object.fromEntries(
    Object.entries(FACT_FILES).map(([key, path]) => [key, readIfPresent(join(folder, path))]),
  ) as RepoFacts['files'];
  const enabledPacks = Object.keys(JSON.parse(files.settings ?? '{}').enabledPlugins ?? {})
    .map((id) => id.split('@'))
    .filter(([plugin, marketplace]) => marketplace === MARKETPLACE && plugin !== CORE_PLUGIN)
    .map(([plugin]) => plugin!);
  const toolFiles = paths.filter((path) => ['package.json', 'Makefile', 'justfile'].includes(basename(path)));

  return {
    name,
    packs: PACKS.filter((pack) => enabledPacks.includes(pack) || detectPacks(folder, paths).includes(pack)),
    files,
    hasCode: paths.some((path) => [...LINTED_EXTENSIONS, ...CHECKED_EXTENSIONS].includes(extname(path).slice(1))),
    hasGlossary: paths.some((path) => /^GLOSSARY(-MAP)?\.md$/.test(basename(path))),
    hasVerifySkill: paths.some((path) => path.endsWith('.claude/skills/verify/SKILL.md')),
    hasTests: paths.some((path) => /(\.|_|^|\/)(test|spec)[._]|(^|\/)(tests?|__tests__)\//.test(path)),
    lintConfig: paths
      .filter((path) => /^eslint\.config\./.test(basename(path)))
      .map((path) => readFileSync(join(folder, path), 'utf8'))
      .join('\n'),
    usesCommentCheck: toolFiles.some((path) => readFileSync(join(folder, path), 'utf8').includes('check-comments')),
    commentCounts: countComments(folder, paths),
  };
}

export function inspectCommit({ root, name }: GitState, ref: string) {
  const snapshot = mkdtempSync(join(tmpdir(), 'ai-standard-'));
  try {
    execFileSync('sh', ['-c', 'git archive "$1" | tar -x -C "$2"', 'sh', ref, snapshot], { cwd: root });
    return inspectFolder(snapshot, name);
  } finally {
    rmSync(snapshot, { recursive: true });
  }
}
