import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { issueProgress, type Issue, type PullRequest } from './issue-progress.ts';

type PullRequestReply = Pick<PullRequest, 'number' | 'state' | 'body' | 'mergedAt'> & {
  headRefName: string;
  mergeCommit: { oid: string } | null;
};

type OpenIssue = Issue & { id: string; parentId: string | null };

type IssueReply = Pick<OpenIssue, 'id' | 'number' | 'body'> & {
  parent: { id: string } | null;
  timelineItems: { nodes: { createdAt: string }[] };
  subIssuesSummary: { total: number; completed: number };
};

const OPEN_ISSUES_QUERY = `
  query ($owner: String!, $repo: String!, $endCursor: String) {
    repository(owner: $owner, name: $repo) {
      issues(states: OPEN, first: 100, after: $endCursor) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          number
          body
          parent { id }
          timelineItems(last: 1, itemTypes: REOPENED_EVENT) {
            nodes { ... on ReopenedEvent { createdAt } }
          }
          subIssuesSummary { total completed }
        }
      }
    }
  }`;

const { values: options, positionals: cleanedBranches } = parseArgs({
  options: { 'dry-run': { type: 'boolean', default: false } },
  allowPositionals: true
});

function run(command: string, args: string[], input?: string) {
  return execFileSync(command, args, { encoding: 'utf8', input, maxBuffer: Infinity });
}

function linesOf(output: string) {
  return output.split('\n').filter(Boolean);
}

function change(description: string, args: string[], input?: string) {
  if (options['dry-run']) return console.log(`would: ${description}`);
  run('gh', args, input);
  console.log(description);
}

function readPullRequests(): PullRequest[] {
  const landedCommits = new Set(
    linesOf(run('git', ['rev-list', 'origin/main', '--remotes=origin/feature']))
  );
  const remainingBranches = new Set(
    linesOf(run('git', ['for-each-ref', '--format=%(refname:lstrip=2)', 'refs/heads']))
  );
  for (const branch of cleanedBranches) remainingBranches.delete(branch);

  const fields = 'number,state,body,mergedAt,headRefName,mergeCommit';
  const replies: PullRequestReply[] = JSON.parse(
    run('gh', ['pr', 'list', '--state', 'all', '--limit', '10000', '--json', fields])
  );
  return replies.map(({ headRefName, mergeCommit, ...pullRequest }) => ({
    ...pullRequest,
    isLanded: mergeCommit !== null && landedCommits.has(mergeCommit.oid),
    isCleanedUp: !remainingBranches.has(headRefName)
  }));
}

function readOpenIssues(): OpenIssue[] {
  const output = run('gh', [
    ...['api', 'graphql', '--paginate'],
    ...['-F', 'owner={owner}', '-F', 'repo={repo}', '-f', `query=${OPEN_ISSUES_QUERY}`],
    ...['--jq', '.data.repository.issues.nodes[] | tojson']
  ]);
  return linesOf(output).map((line) => {
    const { id, number, body, parent, timelineItems, subIssuesSummary }: IssueReply = JSON.parse(line);
    return {
      id,
      number,
      body,
      parentId: parent?.id ?? null,
      reopenedAt: timelineItems.nodes[0]?.createdAt ?? null,
      subIssueCount: subIssuesSummary.total,
      openSubIssueCount: subIssuesSummary.total - subIssuesSummary.completed
    };
  });
}

const pullRequests = readPullRequests();
const openIssues = readOpenIssues();

function closeIfFinished(issue: OpenIssue): boolean {
  const closedSubIssues = openIssues
    .filter(({ parentId }) => parentId === issue.id)
    .filter(closeIfFinished);
  const openSubIssueCount = issue.openSubIssueCount - closedSubIssues.length;
  const progress = issueProgress({ ...issue, openSubIssueCount }, pullRequests);
  if (!progress) return false;
  const { body, finishedPullRequestNumbers, reasonsToStayOpen } = progress;
  const issueNumber = String(issue.number);

  if (body !== issue.body) {
    const editFromInput = ['issue', 'edit', issueNumber, '--body-file', '-'];
    change(`tick the finished items of issue #${issueNumber}`, editFromInput, body);
  }

  if (reasonsToStayOpen.length > 0) {
    console.log(`keep issue #${issueNumber}: ${reasonsToStayOpen.join(', ')}`);
    return false;
  }
  const merged = finishedPullRequestNumbers.map((number) => `#${number}`).join(', ');
  const comment = `All the work for this issue is merged: ${merged}. Closed by \`tidy\`.`;
  change(`close issue #${issueNumber}, finished by ${merged}`, [
    ...['issue', 'close', issueNumber, '--comment', comment]
  ]);
  return true;
}

const openIssueIds = new Set(openIssues.map(({ id }) => id));
for (const issue of openIssues) {
  const isUpdatedWithItsParent = issue.parentId !== null && openIssueIds.has(issue.parentId);
  if (!isUpdatedWithItsParent) closeIfFinished(issue);
}
