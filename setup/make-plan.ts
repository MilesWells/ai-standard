import { findGaps, type Gap } from './gaps.ts';
import type { FiledIssues } from './github.ts';
import type { RepoFacts } from './inspect-repo.ts';
import { missingLabels, type Label } from './labels.ts';
import { addStandardsSection, addTidyScripts, enablePlugins, ignoreClaudeFiles } from './repo-files.ts';
import { CORE_PLUGIN } from './standard.ts';

export type FileChange = { path: string; content: string };
export type Plan = { plugins: string[]; fileChanges: FileChange[]; labels: Label[]; gaps: Gap[] };

type PlanInput = {
  facts: RepoFacts;
  packs: string[];
  existingLabels: string[];
  filedIssues: FiledIssues;
  checksSpec: string | null;
  tidyCommand: string;
  setupCommand: string;
};

export function makePlan(input: PlanInput): Plan {
  const { facts, packs, existingLabels, filedIssues, checksSpec, tidyCommand, setupCommand } = input;
  const { settings, claudeMd, packageJson, gitignore } = facts.files;
  const plugins = [CORE_PLUGIN, ...packs];

  const wantedFiles = [
    { path: '.claude/settings.json', before: settings, content: enablePlugins(settings, plugins) },
    {
      path: 'CLAUDE.md',
      before: claudeMd,
      content: addStandardsSection(claudeMd, { repoName: facts.name, plugins, setupCommand }),
    },
    { path: '.gitignore', before: gitignore, content: ignoreClaudeFiles(gitignore) },
    ...(packageJson !== undefined && !/"tidy"\s*:/.test(packageJson)
      ? [{ path: 'package.json', before: packageJson, content: addTidyScripts(packageJson, tidyCommand) }]
      : []),
  ];

  return {
    plugins,
    fileChanges: wantedFiles
      .filter(({ before, content }) => content !== before)
      .map(({ path, content }) => ({ path, content })),
    labels: missingLabels(existingLabels),
    gaps: findGaps({ ...facts, packs }, { checksSpec }).filter(({ id }) => !filedIssues.gapIds.includes(id)),
  };
}
