import assert from 'node:assert/strict';
import { test } from 'node:test';
import { issueProgress, type Issue, type PullRequest } from '../plugins/ai-standard/scripts/tidy/issue-progress.ts';

const ISSUE_NUMBER = 5;

function issue(changes: Partial<Issue> = {}): Issue {
  return { number: ISSUE_NUMBER, body: '', reopenedAt: null, subIssueCount: 0, openSubIssueCount: 0, ...changes };
}

function pullRequest(number: number, changes: Partial<PullRequest> = {}): PullRequest {
  return {
    number,
    state: 'MERGED',
    body: `Part of #${ISSUE_NUMBER}.`,
    mergedAt: '2026-01-02T00:00:00Z',
    isLanded: true,
    isCleanedUp: true,
    ...changes
  };
}

const PLAN = 'Bottom first:\n\n1. #10. Sort.\n2. [ ] #11 fixes the shelf (#3).\n';
const TICKED_PLAN = 'Bottom first:\n\n1. [x] #10. Sort.\n2. [x] #11 fixes the shelf (#3).\n';
const FIX = pullRequest(10, { body: `Why.\n\nFixes #${ISSUE_NUMBER}.` });

test('finishes and ticks a plan when each step is merged', () => {
  assert.deepEqual(issueProgress(issue({ body: PLAN }), [pullRequest(11), pullRequest(10)]), {
    body: TICKED_PLAN,
    finishedPullRequestNumbers: [10, 11],
    reasonsToStayOpen: []
  });
});

test('finishes an issue that a merged pull request fixes', () => {
  const steps = '1. Open Prog.\n2. Flip four records.';
  assert.deepEqual(issueProgress(issue({ body: steps }), [FIX]), {
    body: steps,
    finishedPullRequestNumbers: [10],
    reasonsToStayOpen: []
  });
});

const CRITERIA = '1. Install it.\n\n## Done when\n\n- [ ] Lint passes.\n- [ ] Lint fails on a comment.\n';
const LATER = '\n## Later\n\n- [ ] Measure it on a phone.\n';

test('ticks the Done when items of an issue that a merged pull request fixes', () => {
  assert.deepEqual(issueProgress(issue({ body: CRITERIA }), [FIX]), {
    body: CRITERIA.replaceAll('[ ]', '[x]'),
    finishedPullRequestNumbers: [10],
    reasonsToStayOpen: []
  });
});

test('ticks no item outside Done when', () => {
  const progress = issueProgress(issue({ body: CRITERIA + LATER }), [FIX]);
  assert.equal(progress?.body, CRITERIA.replaceAll('[ ]', '[x]') + LATER);
  assert.deepEqual(progress?.reasonsToStayOpen, ['unticked items: 1']);
});

for (const { why, changes = {}, pullRequests = [FIX] } of [
  { why: 'a pull request is only part of the issue', pullRequests: [pullRequest(10)] },
  { why: 'another pull request is unfinished', pullRequests: [FIX, pullRequest(11, { state: 'OPEN' })] },
  { why: 'the issue was reopened after the fix', changes: { reopenedAt: '2026-01-03T00:00:00Z' } }
]) {
  test(`leaves the Done when items unticked when ${why}`, () => {
    assert.equal(issueProgress(issue({ body: CRITERIA, ...changes }), pullRequests)?.body, CRITERIA);
  });
}

test('finishes a parent when its last sub-issue is closed', () => {
  const parent = issue({ subIssueCount: 3 });
  assert.deepEqual(issueProgress(parent, [pullRequest(10)])?.reasonsToStayOpen, []);
});

test('ticks only the merged steps of a plan in progress', () => {
  const progress = issueProgress(issue({ body: PLAN }), [
    pullRequest(10),
    pullRequest(11, { state: 'OPEN', mergedAt: null, isLanded: false })
  ]);
  assert.equal(progress?.body, TICKED_PLAN.replace('[x] #11', '[ ] #11'));
  assert.ok(progress?.reasonsToStayOpen.includes('#11 is open'));
});

for (const { why, body = '', changes = {}, pullRequests = [FIX] } of [
  { why: 'a pull request is only part of it', pullRequests: [pullRequest(10)] },
  {
    why: 'a step has no pull request yet',
    body: '1. #10. Sort.\n2. Shuffle.',
    pullRequests: [pullRequest(10)]
  },
  {
    why: 'a step was closed without a merge',
    body: PLAN,
    pullRequests: [pullRequest(10), pullRequest(11, { state: 'CLOSED' })]
  },
  {
    why: 'its sub-issues are closed but a step has no pull request',
    body: '1. Shuffle.',
    changes: { subIssueCount: 1 },
    pullRequests: [pullRequest(10)]
  },
  { why: 'an item is unticked', body: '- [ ] Measure it on a phone' },
  { why: 'a sub-issue is open', changes: { subIssueCount: 2, openSubIssueCount: 1 } },
  { why: 'it was reopened after the fix', changes: { reopenedAt: '2026-01-03T00:00:00Z' } },
  {
    why: 'another fix is open',
    pullRequests: [FIX, { ...FIX, number: 11, state: 'OPEN' as const }]
  },
  {
    why: 'part of the work has not landed',
    pullRequests: [FIX, pullRequest(11, { isLanded: false })]
  },
  {
    why: 'a branch is not cleaned up',
    pullRequests: [FIX, pullRequest(11, { isCleanedUp: false })]
  }
]) {
  test(`keeps an issue open when ${why}`, () => {
    const progress = issueProgress(issue({ body, ...changes }), pullRequests);
    assert.equal(progress?.reasonsToStayOpen.length, 1);
  });
}

test('leaves an issue alone when a pull request only mentions it', () => {
  const mentions = `This does not fix #${ISSUE_NUMBER}. It replaces the test from #${ISSUE_NUMBER}.`;
  assert.equal(issueProgress(issue(), [pullRequest(10, { body: mentions })]), undefined);
});
