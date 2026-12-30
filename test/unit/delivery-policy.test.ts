// @vitest-environment node
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempDisposableSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it, onTestFinished } from 'vitest';

// The installed CLI exposes its argument parser with injectable GitHub transports.
const helper = path.resolve('.agents/skills/deliver/deliver.mjs');
const { runCommand } = await import(/* @vite-ignore */ helper);
const repository = 'fixture/site';
const head = 'a'.repeat(40);
const actor = { login: 'fixture' };
const empty = { nodes: [], pageInfo: { hasNextPage: false } };
const sentence = "A delivery run's grant covers the pull requests it opens.";
const directories = [
  'src/pages/',
  'src/components/',
  'src/layouts/',
  'src/styles/',
];
const permanent = [
  'src/server/db/migrations/001.sql',
  'wrangler.toml',
  'cloudflare.config.ts',
  'scripts/require-production-confirmation.ts',
];
const builtIn = [
  'scripts/guard.mjs',
  'docs/agents/delivery.md',
  '.codex/hooks.json',
  'docs/agents/merging.md',
];

function fixture() {
  const temp = mkdtempDisposableSync(path.join(tmpdir(), 'policy-'));
  onTestFinished(() => temp.remove());
  const root = temp.path;
  const cwd = path.join(root, 'site');
  mkdirSync(cwd);
  const git = (...args: string[]) =>
    execFileSync(
      'git',
      [
        '-c',
        'core.hooksPath=disabled',
        '-c',
        'commit.gpgsign=false',
        '-c',
        'user.name=Fixture',
        '-c',
        'user.email=fixture@example.test',
        ...args,
      ],
      { cwd, stdio: 'pipe' },
    );
  git('init', '-b', 'main');
  git(
    'remote',
    'add',
    'origin',
    'https://example.invalid/' + repository + '.git',
  );
  for (const file of ['.claude/settings.json', '.codex/hooks.json']) {
    mkdirSync(path.join(cwd, path.dirname(file)));
    copyFileSync(file, path.join(cwd, file));
  }
  git('add', '.');
  git('commit', '-m', 'fixture');
  writeFileSync(
    path.join(root, 'config.toml'),
    'approvals_reviewer = "auto_review"',
  );
  const policy = 'docs/agents/delivery.md';
  const delivery = existsSync(policy) ? readFileSync(policy, 'utf8') : '';
  const guide = readFileSync('docs/agents/merging.md', 'utf8');
  const issue = {
    typename: 'Issue',
    number: 1,
    state: 'OPEN',
    author: actor,
    title: 'Example',
    body:
      '## Problem Statement\nExample\n## Solution\n' +
      [...directories, ...permanent, ...builtIn].join(' '),
    labels: { nodes: [{ name: 'ready-for-agent' }] },
    comments: empty,
    assignees: empty,
    renames: empty,
    blockedBy: empty,
    subIssues: empty,
    closedByPullRequestsReferences: empty,
  };
  const contexts = {
    nodes: [{ name: 'build', status: 'COMPLETED', conclusion: 'SUCCESS' }],
    totalCount: 1,
  };
  const history = {
    nodes: [{ messageHeadline: 'fixture', statusCheckRollup: { contexts } }],
  };
  const pullRequest = {
    number: 2,
    state: 'OPEN',
    author: actor,
    headRefOid: head,
    baseRefName: 'main',
    headRefName: 'feat/1-example',
    body: 'Closes #1',
    changedFiles: 1,
  };
  const settings = { 'delivery.md': delivery, 'merging.md': guide };
  const files = [{ filename: 'README.md', previous_filename: '' }];
  function graphql() {
    const entries = Object.entries(settings).map(([name, text]) => ({
      name,
      object: { text },
    }));
    return {
      viewer: actor,
      repository: {
        nameWithOwner: repository,
        owner: actor,
        defaultBranchRef: {
          name: 'main',
          target: { oid: head, history, settings: { object: { entries } } },
        },
        i1: issue,
        pullRequests: empty,
        pullRequest,
      },
    };
  }
  const invoke = (...args: string[]) =>
    runCommand(args, { cwd, codexHome: root, graphql, rest: () => files });
  const plan = (harness = 'codex', proof = true) =>
    invoke(
      'plan',
      '1',
      '--repo',
      repository,
      '--harness',
      harness,
      '--session',
      'owner',
      '--permission-mode',
      harness === 'claude' ? 'auto' : 'default',
      ...(proof ? ['--guarded', cwd] : []),
    );
  return { cwd, settings, plan, invoke, files, pullRequest };
}

it('recognizes the opt-in only with both lists, visible grant and matching hooks', () => {
  const { cwd, settings, plan } = fixture();
  for (const harness of ['codex', 'claude']) {
    expect(plan(harness)).toMatchObject({
      ready: true,
      order: [1],
      refusals: [],
    });
  }
  const refuses = (id: string, proof = true) =>
    expect(plan('codex', proof).refusals).toContainEqual(
      expect.objectContaining({ id }),
    );
  refuses('guard', false);
  const original = { ...settings };
  for (const field of ['Held paths', 'Always held paths']) {
    settings['delivery.md'] = original['delivery.md'].replace(
      '## ' + field,
      '## Missing',
    );
    refuses('held-paths');
  }
  settings['delivery.md'] = original['delivery.md'].replace('^src/pages/', '[');
  refuses('held-paths');
  Object.assign(settings, original);
  for (const hidden of [
    '',
    '<!-- ' + sentence + ' -->',
    '~~~\n' + sentence + '\n~~~',
  ]) {
    settings['merging.md'] = original['merging.md'].replace(sentence, hidden);
    refuses('merging-guide');
  }
  Object.assign(settings, original);
  const codex = path.join(cwd, '.codex/hooks.json');
  writeFileSync(
    codex,
    readFileSync(codex, 'utf8').replace(
      'require-production-confirmation.ts',
      'missing.ts',
    ),
  );
  refuses('hooks');
}, 60000);

it('restricts the grant to the owner, green head and reviewed paths', () => {
  const { cwd, plan, invoke, files, pullRequest } = fixture();
  const preview = plan();
  expect(preview.ready).toBe(true);
  expect(preview.held.always).toHaveLength(permanent.length);
  expect(preview.held.unlessLifted).toHaveLength(directories.length);
  const record = path.join(cwd, '.git/deliver/run.json');
  mkdirSync(path.dirname(record));
  type Rule = { pattern: string };
  const limits = preview.tickets[0].likelyHeld.filter(
    (rule: Rule) =>
      ![...preview.held.always, ...preview.held.unlessLifted].some(
        (item) => item.pattern === rule.pattern,
      ),
  );
  function snapshot(lift = '') {
    const held = {
      ...preview.held,
      ownLimits: limits,
      unlessLifted: preview.held.unlessLifted.map((rule: Rule) => ({
        ...rule,
        lifted: rule.pattern === lift,
      })),
    };
    writeFileSync(
      record,
      JSON.stringify({
        repository,
        session: 'owner',
        held,
        answers: Object.fromEntries(
          preview.held.always.map(({ pattern }: Rule) => [
            'lift:' + pattern,
            true,
          ]),
        ),
        log: [],
        leftOut: [],
        specs: [],
        parksInARow: [],
        tickets: [{ number: 1, pr: 2, newestPull: 1, state: 'landing', head }],
      }),
    );
  }
  function grant(
    filename: string,
    session = 'owner',
    pr = '2',
    requested = head,
  ) {
    files[0]!.filename = filename;
    return invoke(
      'grant',
      '--session',
      session,
      '--pr',
      pr,
      '--head',
      requested,
    ).granted;
  }
  snapshot();
  expect(grant('README.md')).toBe(true);
  expect(() => grant('README.md', 'other')).toThrow(/belongs/);
  expect(() => grant('README.md', 'owner', '3')).toThrow(/did not open/);
  pullRequest.headRefOid = 'b'.repeat(40);
  expect(() => grant('README.md')).toThrow(/head/);
  expect(() =>
    grant('README.md', 'owner', '2', pullRequest.headRefOid),
  ).toThrow(/last reported green/);
  pullRequest.headRefOid = head;
  for (const directory of directories) {
    const file = directory + 'example';
    snapshot();
    expect(grant(file)).toBe(false);
    const pattern = '^' + directory;
    expect(preview.questions).toContainEqual(
      expect.objectContaining({ id: 'lift:' + pattern }),
    );
    snapshot(pattern);
    expect(grant(file)).toBe(true);
    expect(
      grant(directory === 'src/pages/' ? 'src/styles/a' : 'src/pages/a'),
    ).toBe(false);
  }
  snapshot();
  expect(grant('src/styles/example')).toBe(false);
  for (const file of [...permanent, ...builtIn, 'src/pages', 'SRC/STYLES/a']) {
    expect(grant(file)).toBe(false);
  }
  for (const file of [
    'src/pages-extra/a',
    'wranglerXtoml',
    'cloudflare.config.ts.bak',
    'other/wrangler.toml',
  ])
    expect(grant(file)).toBe(true);
  files[0]!.previous_filename = 'wrangler.toml';
  expect(grant('README.md')).toBe(false);
  files[0]!.previous_filename = '';
  pullRequest.changedFiles = 2;
  expect(grant('README.md')).toBe(false);
  files.push({ filename: 'cloudflare.config.ts', previous_filename: '' });
  expect(grant('README.md')).toBe(false);
  rmSync(record);
  expect(() => grant('README.md')).toThrow(/No delivery run/);
}, 60000);
