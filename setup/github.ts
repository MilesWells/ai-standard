import { execFileSync } from 'node:child_process';
import type { Gap } from './gaps.ts';
import type { Label } from './labels.ts';

export type FiledIssues = { parentNumber: number | null; gapIds: string[] };

const PARENT_MARKER = '<!-- ai-standard:adoption -->';
const gapMarker = (id: string) => `<!-- ai-standard:gap=${id} -->`;
const GAP_MARKER = /<!-- ai-standard:gap=([a-z-]+) -->/;
const PARENT_BODY = `This repo now loads its coding and process rules from the \`ai-standard\` plugins. Each sub-issue is one place where the code or docs do not meet those rules yet.\n\nRunning setup again adds a sub-issue for a new gap, and never files one twice.\n\n${PARENT_MARKER}`;

const gh = (args: string[], input?: string) => execFileSync('gh', args, { encoding: 'utf8', input, maxBuffer: Infinity });

export function readLabels(gitHubRepo: string): string[] {
  const labels: { name: string }[] = JSON.parse(gh(['label', 'list', '-R', gitHubRepo, '--limit', '1000', '--json', 'name']));
  return labels.map(({ name }) => name);
}

export function createLabel(gitHubRepo: string, { name, color, description }: Label) {
  gh(['label', 'create', name, '-R', gitHubRepo, '--color', color, '--description', description]);
}

export function readFiledIssues(gitHubRepo: string): FiledIssues {
  const issues: { number: number; body: string }[] = JSON.parse(
    gh(['issue', 'list', '-R', gitHubRepo, '--state', 'all', '--limit', '10000', '--json', 'number,body']),
  );
  return {
    parentNumber: issues.find(({ body }) => body.includes(PARENT_MARKER))?.number ?? null,
    gapIds: issues.flatMap(({ body }) => GAP_MARKER.exec(body)?.[1] ?? []),
  };
}

function createIssue(gitHubRepo: string, { title, body, labels }: { title: string; body: string; labels: string[] }) {
  const labelOptions = labels.flatMap((label) => ['--label', label]);
  const url = gh(['issue', 'create', '-R', gitHubRepo, '--title', title, '--body-file', '-', ...labelOptions], body).trim();
  return { url, number: Number(url.split('/').at(-1)) };
}

export function createParentIssue(gitHubRepo: string) {
  return createIssue(gitHubRepo, { title: 'Adopt ai-standard', body: PARENT_BODY, labels: ['enhancement'] });
}

export function createGapIssue(gitHubRepo: string, parentNumber: number, { id, title, labels, body }: Gap) {
  const issue = createIssue(gitHubRepo, { title, labels, body: `Part of #${parentNumber}\n\n${body}\n\n${gapMarker(id)}` });
  const databaseId = gh(['api', `repos/${gitHubRepo}/issues/${issue.number}`, '--jq', '.id']).trim();
  gh(['api', '--method', 'POST', `repos/${gitHubRepo}/issues/${parentNumber}/sub_issues`, '-F', `sub_issue_id=${databaseId}`]);
  return issue;
}
