import { CORE_PLUGIN, MARKETPLACE } from './standard.ts';

const STANDARDS_HEADING = '## Standards';
const IGNORED_PATHS = ['.claude/worktrees/', '.claude/settings.local.json'];

const indentOf = (json: string) => /^[ \t]+/m.exec(json)?.[0] ?? '  ';

function editJson(json: string | undefined, edit: (value: Record<string, any>) => void) {
  const value = JSON.parse(json ?? '{}');
  edit(value);
  return `${JSON.stringify(value, null, indentOf(json ?? ''))}\n`;
}

export function enablePlugins(settings: string | undefined, plugins: string[]) {
  return editJson(settings, (value) => {
    value.enabledPlugins = {
      ...value.enabledPlugins,
      ...Object.fromEntries(plugins.map((plugin) => [`${plugin}@${MARKETPLACE}`, true])),
    };
  });
}

export function addTidyScripts(packageJson: string, tidyCommand: string) {
  return editJson(packageJson, (value) => {
    value.scripts = { tidy: tidyCommand, 'tidy:dry-run': `${tidyCommand} --dry-run`, ...value.scripts };
  });
}

export function ignoreClaudeFiles(gitignore = '') {
  const lines = gitignore.split('\n').map((line) => line.trim());
  const missing = IGNORED_PATHS.filter((path) => !lines.includes(path));
  if (missing.length === 0) return gitignore;
  const separator = gitignore === '' || gitignore.endsWith('\n') ? '' : '\n';
  return `${gitignore}${separator}${missing.join('\n')}\n`;
}

function standardsSection(plugins: string[], setupCommand: string) {
  const names = plugins.map((plugin) => `\`${plugin}\``).join(', ');
  return `${STANDARDS_HEADING}

The coding and process rules for this repo come from the Claude Code plugins ${names}. Your context must have a heading "<plugin> rules are loaded" for each one. If one is missing, do no work. Say which one is missing and that \`${setupCommand}\` reports what it needs, then stop.

This file adds what only this repo needs: its commands, its domain rules, and its exceptions. It wins wherever it and the plugins disagree.
`;
}

export function addStandardsSection(
  claudeMd: string | undefined,
  { repoName, plugins, setupCommand }: { repoName: string; plugins: string[]; setupCommand: string },
) {
  const section = standardsSection([CORE_PLUGIN, ...plugins.filter((plugin) => plugin !== CORE_PLUGIN)], setupCommand);
  if (claudeMd === undefined) return `# ${repoName}\n\n${section}`;

  const start = claudeMd.search(new RegExp(`^${STANDARDS_HEADING}$`, 'm'));
  if (start !== -1) {
    const afterHeading = start + STANDARDS_HEADING.length;
    const nextHeading = claudeMd.slice(afterHeading).search(/^#{1,6} /m);
    const rest = nextHeading === -1 ? '' : `\n${claudeMd.slice(afterHeading + nextHeading)}`;
    return `${claudeMd.slice(0, start)}${section}${rest}`;
  }

  const secondHeading = claudeMd.slice(1).search(/^#{1,6} /m) + 1;
  if (secondHeading === 0) return `${claudeMd.trimEnd()}\n\n${section}`;
  return `${claudeMd.slice(0, secondHeading)}${section}\n${claudeMd.slice(secondHeading)}`;
}
