import type { RepoFacts } from './inspect-repo.ts';

export type Gap = { id: string; title: string; labels: string[]; body: string };
type GapContext = { checksSpec: string | null };
type GapCheck = Omit<Gap, 'body'> & {
  isOpen: (facts: RepoFacts) => boolean;
  body: (facts: RepoFacts, context: GapContext) => string;
};

const MOVED_RULES = [
  { place: 'the section on questions and decisions', pattern: /^#+ Questions and decisions$/m },
  { place: 'the section on nits', pattern: /^#+ Nits$/m },
  { place: 'the steps to link a GitHub stack', pattern: /gh stack link/ },
  { place: 'the pointers to `docs/agents/`', pattern: /docs\/agents\// },
];

const movedRulesIn = ({ files }: RepoFacts) => MOVED_RULES.filter(({ pattern }) => pattern.test(files.claudeMd ?? ''));

const wantedLintRules = ({ packs }: RepoFacts) => [
  { rule: '`standard/no-comments`, from `@ai-standard/checks/eslint`', pattern: /no-comments/ },
  { rule: '`no-nested-ternary`, from ESLint', pattern: /no-nested-ternary/ },
  ...(packs.includes('ai-standard-typescript')
    ? [
        {
          rule: 'the rules in `@ai-standard/checks/eslint/type-rules`, with typescript-eslint\'s `recommendedTypeChecked`',
          pattern: /type-rules/,
        },
      ]
    : []),
  ...(packs.includes('ai-standard-react')
    ? [
        { rule: '`standard/one-component-per-file`, for component files but not stories', pattern: /one-component-per-file/ },
        { rule: '`standard/component-has-stories`, for the components folder', pattern: /component-has-stories/ },
      ]
    : []),
  ...(packs.includes('ai-standard-tailwind')
    ? [
        {
          rule: '`better-tailwindcss/enforce-canonical-classes`, from `eslint-plugin-better-tailwindcss`',
          pattern: /enforce-canonical-classes/,
        },
      ]
    : []),
];

const missingLintRules = (facts: RepoFacts) =>
  wantedLintRules(facts).filter(({ pattern }) => !pattern.test(facts.lintConfig));

const usesSharedLint = ({ lintConfig }: RepoFacts) => lintConfig.includes('@ai-standard/checks');

const bullets = (lines: string[]) => lines.map((line) => `- ${line}`).join('\n');

const installStep = ({ checksSpec }: GapContext) =>
  checksSpec === null
    ? 'Install the `@ai-standard/checks` package at its latest `checks-v*` tag.'
    : `Install the checks at a pinned version: \`pnpm add -D '${checksSpec}'\`.`;

const GAP_CHECKS: GapCheck[] = [
  {
    id: 'claude-md',
    title: 'Describe this repo in CLAUDE.md',
    labels: ['enhancement', 'ready-for-agent'],
    isOpen: ({ files }) => files.claudeMd === undefined,
    body: () =>
      'Setup created `CLAUDE.md` with only its **Standards** section. Add what an agent cannot work out quickly from the code: what the project is, the commands that run and check it, and any rule that only this repo has.\n\n## Done when\n\n- [ ] Every command listed in it has been run and works.\n- [ ] It repeats no rule that an `ai-standard` plugin already loads.',
  },
  {
    id: 'moved-rules',
    title: 'Remove the rules that ai-standard now loads',
    labels: ['enhancement', 'ready-for-agent'],
    isOpen: (facts) => movedRulesIn(facts).length > 0,
    body: (facts) =>
      `\`CLAUDE.md\` still holds rules that the \`ai-standard\` plugins load:\n\n${bullets(movedRulesIn(facts).map(({ place }) => place))}\n\nThe repo wins over the plugins, so an old copy here hides every later improvement to the shared rule.\n\n## Done when\n\n- [ ] Each copied rule is deleted. A real difference stays, written as an exception of this repo.\n- [ ] Skills and docs in the repo that repeat a shared skill are deleted, or hold only what this repo adds.`,
  },
  {
    id: 'glossary',
    title: 'Write the first glossary',
    labels: ['enhancement', 'ready-for-agent'],
    isOpen: ({ hasGlossary }) => !hasGlossary,
    body: () =>
      'The naming rule tells agents to use the terms in `GLOSSARY.md`, and there is none. Write it with `/mattpocock-skills:domain-modeling`.\n\n## Done when\n\n- [ ] `GLOSSARY.md` defines each domain concept that the code names, with the synonyms to avoid.\n- [ ] Terms whose meaning the code does not settle are listed as questions in the pull request.',
  },
  {
    id: 'verify-skill',
    title: 'Create a verification skill',
    labels: ['enhancement', 'ready-for-agent'],
    isOpen: ({ hasCode, hasVerifySkill }) => hasCode && !hasVerifySkill,
    body: () =>
      'A change must be proven on the running system, and this repo has no `verify` skill that says how. Create one with `/pstack:create-verification-skill`.\n\n## Done when\n\n- [ ] `.claude/skills/verify/SKILL.md` drives the real app, tool, or service the way a user does.\n- [ ] It says what it does not prove.\n- [ ] It fails when a feature it covers is broken on purpose.',
  },
  {
    id: 'tests',
    title: 'Set up automated tests',
    labels: ['enhancement', 'ready-for-agent'],
    isOpen: ({ hasCode, hasTests }) => hasCode && !hasTests,
    body: () =>
      'The repo has code and no tests.\n\n## Done when\n\n- [ ] One command runs the tests, and `CLAUDE.md` names it.\n- [ ] The most important behavior has a test that fails when the code it guards is broken.',
  },
  {
    id: 'lint',
    title: 'Turn on the shared lint rules',
    labels: ['enhancement', 'ready-for-agent'],
    isOpen: (facts) =>
      facts.hasCode &&
      facts.files.packageJson !== undefined &&
      (missingLintRules(facts).length > 0 || !usesSharedLint(facts)),
    body: (facts, context) =>
      `1. ${installStep(context)}\n2. Turn on each rule that is missing. Register the plugin as \`standard\`.\n3. Delete the repo's own copy of any rule that the package has.\n4. Fix each finding at its root. Do not suppress a rule or exempt a file.\n\n${
        missingLintRules(facts).length > 0
          ? `Missing today:\n\n${bullets(missingLintRules(facts).map(({ rule }) => rule))}`
          : 'Every rule is on today, but from a copy in this repo.'
      }\n\n## Done when\n\n- [ ] Lint passes with every rule on.\n- [ ] Lint fails on a comment added on purpose.`,
  },
  {
    id: 'comment-check',
    title: 'Check shell, Python, GDScript, and SQL for comments',
    labels: ['enhancement', 'ready-for-agent'],
    isOpen: ({ hasCode, usesCommentCheck }) => hasCode && !usesCommentCheck,
    body: ({ commentCounts, files }, context) => {
      const total = Object.values(commentCounts).reduce((sum, count) => sum + count, 0);
      const byLanguage = Object.entries(commentCounts).map(([extension, count]) => `\`.${extension}\`: ${count}`);
      const run =
        files.packageJson === undefined
          ? `Run \`check-comments\` from the repo's check command: \`pnpm --package='${context.checksSpec ?? '<checks package>'}' dlx check-comments\`.`
          : `${installStep(context)} Then run \`check-comments\` from the repo's check command.`;
      return `Comments are banned in every language, and ESLint cannot read these files. \`check-comments\` reads shell, Python, GDScript, and SQL.\n\n${run} Pass \`--ignore <path>\` for vendored code only.\n\n${
        total === 0
          ? 'It finds no comments today, so turning it on needs no other change.'
          : `It finds ${total} comments today:\n\n${bullets(byLanguage)}\n\nMove each reason worth keeping into a name, a test title, or a doc before you delete the comment. Do not edit a migration that has already run if its tool checks the file's hash.`
      }\n\n## Done when\n\n- [ ] The check runs with the repo's other checks and passes.\n- [ ] It fails on a comment added on purpose.`;
    },
  },
];

export const findGaps = (facts: RepoFacts, context: GapContext): Gap[] =>
  GAP_CHECKS.filter(({ isOpen }) => isOpen(facts)).map(({ id, title, labels, body }) => ({
    id,
    title,
    labels,
    body: body(facts, context),
  }));
