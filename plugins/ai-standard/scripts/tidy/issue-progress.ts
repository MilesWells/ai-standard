export type PullRequest = {
  number: number;
  state: 'OPEN' | 'CLOSED' | 'MERGED';
  body: string;
  mergedAt: string | null;
  isLanded: boolean;
  isCleanedUp: boolean;
};

export type Issue = {
  number: number;
  body: string;
  reopenedAt: string | null;
  subIssueCount: number;
  openSubIssueCount: number;
};

export type IssueProgress = {
  body: string;
  finishedPullRequestNumbers: number[];
  reasonsToStayOpen: string[];
};

const SENTENCE_START = String.raw`(?:^|[.!?]\s+)`;
const FIXED_ISSUE = new RegExp(
  String.raw`${SENTENCE_START}(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):? #(\d+)\b`,
  'gim'
);
const PARENT_ISSUE = new RegExp(String.raw`${SENTENCE_START}(?:part of|for|plan:) #(\d+)\b`, 'gim');
const STEP = /^\d+[.)] /gm;
const PULL_REQUEST_STEP = /^(\d+[.)] )(?:\[([ xX])\] )?#(\d+)\b/gm;
const UNTICKED_ITEM = /^\s*(?:[-*+]|\d+[.)]) \[ \] /gm;
const DONE_WHEN_SECTION = /^#+ Done when[ \t]*$[\s\S]*?(?=^#+ |(?![\s\S]))/gim;

function issueNumbersIn(body: string, link: RegExp) {
  return [...body.matchAll(link)].map(([, issueNumber]) => Number(issueNumber));
}

function isFinished({ state, isLanded, isCleanedUp }: PullRequest) {
  return state === 'MERGED' && isLanded && isCleanedUp;
}

function unfinishedReason({ number, state, isLanded }: PullRequest) {
  if (state === 'OPEN') return `#${number} is open`;
  if (!isLanded) return `#${number} has not reached main or a feature branch`;
  return `the branch of #${number} is not cleaned up`;
}

function tickFinishedSteps(body: string, finishedNumbers: Set<number>) {
  return body.replace(PULL_REQUEST_STEP, (_, marker, tick = ' ', pullRequestNumber) => {
    const newTick = finishedNumbers.has(Number(pullRequestNumber)) ? 'x' : tick;
    return `${marker}[${newTick}] #${pullRequestNumber}`;
  });
}

function tickDoneWhenItems(body: string) {
  return body.replace(DONE_WHEN_SECTION, (section) =>
    section.replace(UNTICKED_ITEM, (item) => item.replace('[ ]', '[x]'))
  );
}

function listsAllItsWork(body: string, subIssueCount: number) {
  const stepCount = body.match(STEP)?.length ?? 0;
  const pullRequestStepCount = body.match(PULL_REQUEST_STEP)?.length ?? 0;
  return stepCount === pullRequestStepCount && stepCount + subIssueCount > 0;
}

export function issueProgress(
  issue: Issue,
  pullRequests: PullRequest[]
): IssueProgress | undefined {
  const stepNumbers = new Set(
    [...issue.body.matchAll(PULL_REQUEST_STEP)].map(([, , , number]) => Number(number))
  );
  const fixes = ({ body }: PullRequest) => issueNumbersIn(body, FIXED_ISSUE).includes(issue.number);
  const isPartOfIssue = ({ body }: PullRequest) =>
    issueNumbersIn(body, PARENT_ISSUE).includes(issue.number);

  const related = pullRequests.filter(
    (pullRequest) =>
      pullRequest.state !== 'CLOSED' &&
      (stepNumbers.has(pullRequest.number) || fixes(pullRequest) || isPartOfIssue(pullRequest))
  );
  const finished = related.filter(isFinished);
  if (finished.length === 0) return undefined;

  const finishedNumbers = finished.map(({ number }) => number).sort((a, b) => a - b);
  const unfinished = related.filter((pullRequest) => !isFinished(pullRequest));
  const { reopenedAt } = issue;
  const wasReopenedAfter = ({ mergedAt }: PullRequest) =>
    reopenedAt !== null && mergedAt !== null && mergedAt < reopenedAt;
  const isFixed =
    unfinished.length === 0 &&
    finished.some((pullRequest) => fixes(pullRequest) && !wasReopenedAfter(pullRequest));

  const bodyWithSteps = tickFinishedSteps(issue.body, new Set(finishedNumbers));
  const body = isFixed ? tickDoneWhenItems(bodyWithSteps) : bodyWithSteps;

  const reasonsToStayOpen = unfinished.map(unfinishedReason);
  const untickedCount = body.match(UNTICKED_ITEM)?.length ?? 0;
  if (untickedCount > 0) reasonsToStayOpen.push(`unticked items: ${untickedCount}`);
  if (issue.openSubIssueCount > 0)
    reasonsToStayOpen.push(`open sub-issues: ${issue.openSubIssueCount}`);
  if (!finished.some(fixes) && !listsAllItsWork(body, issue.subIssueCount))
    reasonsToStayOpen.push(
      'no pull request says it fixes this, and it does not list all its work as pull requests or sub-issues'
    );
  if (finished.every(wasReopenedAfter))
    reasonsToStayOpen.push('reopened after the last merge');

  return { body, finishedPullRequestNumbers: finishedNumbers, reasonsToStayOpen };
}
