import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const STANDARD_ROOT = join(import.meta.dirname, '..');
export const MARKETPLACE = 'ai-standard';
export const CORE_PLUGIN = 'ai-standard';

const MARKETPLACE_SOURCES: Record<string, string> = {
  'claude-plugins-official': 'anthropics/claude-plugins-official',
  'pstack-claude': 'michael-denyer/pstack-claude',
  svelte: 'sveltejs/ai-tools',
};

type Dependency = string | { name: string; marketplace: string };
export type RequiredPlugin = { id: string; marketplace: string; marketplaceSource: string };

const readJson = (path: string) => JSON.parse(readFileSync(join(STANDARD_ROOT, path), 'utf8'));

export const PACKS: string[] = readJson('.claude-plugin/marketplace.json')
  .plugins.map(({ name }: { name: string }) => name)
  .filter((name: string) => name !== CORE_PLUGIN);

export function requiredPlugins(plugins: string[]): RequiredPlugin[] {
  const dependencies = plugins.flatMap(
    (plugin): Dependency[] => readJson(`plugins/${plugin}/.claude-plugin/plugin.json`).dependencies,
  );
  return dependencies
    .filter((dependency) => typeof dependency !== 'string')
    .map(({ name, marketplace }) => ({
      id: `${name}@${marketplace}`,
      marketplace,
      marketplaceSource: MARKETPLACE_SOURCES[marketplace]!,
    }));
}

export const homeRelative = (path: string) => path.replace(new RegExp(`^${homedir()}/`), '~/');

function gitOutput(...args: string[]) {
  try {
    return execFileSync('git', ['-C', STANDARD_ROOT, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

export function checksPackageSpec(): string | null {
  const [, gitHubRepo] = /github\.com[:/](.+?)(?:\.git)?$/.exec(gitOutput('remote', 'get-url', 'origin')) ?? [];
  const [latestTag] = gitOutput('tag', '--list', 'checks-v*', '--sort=-version:refname').split('\n');
  return gitHubRepo && latestTag ? `github:${gitHubRepo}#${latestTag}&path:/packages/checks` : null;
}
