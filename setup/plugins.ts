import { execFileSync } from 'node:child_process';
import { MARKETPLACE, STANDARD_ROOT, requiredPlugins, type RequiredPlugin } from './standard.ts';

const claude = (args: string[], cwd: string) => execFileSync('claude', ['plugin', ...args], { cwd, encoding: 'utf8' });

export type PluginNeeds = { needsMarketplace: boolean; missing: RequiredPlugin[] };

export function findPluginNeeds(plugins: string[], cwd: string): PluginNeeds {
  const marketplaces: { name: string }[] = JSON.parse(claude(['marketplace', 'list', '--json'], cwd));
  const installed: { id: string }[] = JSON.parse(claude(['list', '--json'], cwd));
  return {
    needsMarketplace: !marketplaces.some(({ name }) => name === MARKETPLACE),
    missing: requiredPlugins(plugins).filter(({ id }) => !installed.some((plugin) => plugin.id === id)),
  };
}

export function installPlugins({ needsMarketplace, missing }: PluginNeeds, cwd: string) {
  if (needsMarketplace) claude(['marketplace', 'add', STANDARD_ROOT], cwd);
  for (const { id, marketplaceSource } of missing) {
    claude(['marketplace', 'add', marketplaceSource], cwd);
    claude(['install', id, '--scope', 'project'], cwd);
  }
}
