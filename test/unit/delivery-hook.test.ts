// @vitest-environment node
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempDisposableSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it, onTestFinished } from 'vitest';

const hook = 'scripts/require-production-confirmation.ts';
const guard = 'scripts/guard.mjs';

function fixture() {
  const temp = mkdtempDisposableSync(path.join(tmpdir(), 'delivery hook '));
  onTestFinished(() => temp.remove());
  const root = temp.path;
  const checkout = path.join(root, 'linked');
  const cwd = path.join(checkout, 'scripts');
  mkdirSync(cwd, { recursive: true });
  for (const file of [hook, guard])
    copyFileSync(file, path.join(cwd, path.basename(file)));
  const common = path.join(root, '.git');
  mkdirSync(path.join(common, 'worktrees', 'linked'), { recursive: true });
  writeFileSync(
    path.join(checkout, '.git'),
    'gitdir: ../.git/worktrees/linked\n',
  );
  writeFileSync(
    path.join(common, 'worktrees', 'linked', 'commondir'),
    '../..\n',
  );
  mkdirSync(path.join(common, 'deliver'));
  const record = path.join(common, 'deliver', 'run.json');
  function call(
    session_id: unknown,
    command = 'npm run deploy',
    tool_name = 'Bash',
    codex = false,
  ) {
    const result = spawnSync(
      process.execPath,
      [
        '--experimental-strip-types',
        '--no-warnings',
        path.join(cwd, path.basename(hook)),
        ...(codex ? ['--codex'] : []),
      ],
      {
        cwd,
        timeout: 5000,
        encoding: 'utf8',
        input: JSON.stringify({
          session_id,
          tool_name,
          tool_input: { command },
        }),
      },
    );
    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    if (!result.stdout) return null;
    const { hookSpecificOutput: output } = JSON.parse(result.stdout);
    expect(output.hookEventName).toBe('PreToolUse');
    if (output.permissionDecision === 'deny')
      expect(output.permissionDecisionReason).toMatch(/park/i);
    return output.permissionDecision;
  }
  return { record, call, script: path.join(checkout, guard) };
}

it('tracks delivery ownership across linked worktrees', () => {
  const { record, call } = fixture();
  expect(call('owner')).toBe('ask');
  writeFileSync(record, JSON.stringify({ session: 'owner' }));
  expect(call('owner')).toBe('deny');
  expect(call('owner', 'npm run roster:backfill -- --remote --write')).toBe(
    'deny',
  );
  expect(call('owner', 'bash -c "npm run deploy"')).toBe('deny');
  expect(call('owner', 'rg wrangler scripts')).toBeNull();
  expect(call('owner', 'npm run deploy', 'Monitor')).toBe('deny');
  expect(call(undefined)).toBe('deny');
  expect(call(' ')).toBe('deny');
  expect(call('unknown')).toBe('deny');
  expect(call({})).toBe('deny');
  expect(call('owner\0')).toBe('deny');
  expect(call('other')).toBe('ask');
  writeFileSync(record, JSON.stringify({ session: 'other' }));
  expect(call('owner')).toBe('ask');
  expect(call('other')).toBe('deny');
  writeFileSync(record, '{');
  expect(call('owner')).toBe('deny');
  rmSync(record);
  expect(call('other')).toBe('ask');
}, 60000);

it('keeps attended Codex decisions separate from blocked delivery commands', () => {
  const registration = JSON.parse(readFileSync('.codex/hooks.json', 'utf8'));
  expect(registration.hooks.PreToolUse).toContainEqual(
    expect.objectContaining({
      matcher: '.*',
      hooks: expect.arrayContaining([
        expect.objectContaining({
          command: expect.stringMatching(
            /require-production-confirmation\.ts" --codex/,
          ),
        }),
      ]),
    }),
  );
  const { record, call } = fixture();
  writeFileSync(record, JSON.stringify({ session: 'owner' }));
  expect(call('owner', 'npm run deploy', 'apply_patch', true)).toBeNull();
  if (process.platform === 'win32') {
    expect(
      call('owner', "$env:NPM_CONFIG_ALLOW_SCRIPTS='canvas'", 'Bash', true),
    ).toBe('deny');
  }
  for (const command of [
    'npm run deploy',
    'npm run db:migrate:remote',
    'npx wrangler d1 execute DATABASE --remote',
    'npx wrangler d1 execute DATABASE --remote --file migration.sql',
    'npm run roster:backfill -- --remote --write --operator=operator-id',
    'npx wrangler d1 export DATABASE --remote',
    'npm run secrets:put -- KEY',
    'npm run corpus:import -- --commit --wipe',
    'npm approve-scripts',
    'npx cf unknown',
  ]) {
    expect(call('owner', command, 'Bash', true)).toBe('deny');
    expect(call('other', command, 'Bash', true)).toBeNull();
    expect(call('owner', command, 'PowerShell')).toBe('deny');
    expect(call('other', command)).toBe('ask');
  }
  for (const command of [
    'git status',
    'npm run deploy:check',
    'gh issue view 1 --json body --jq ".body | contains(\\"wrangler\\")"',
    'rg wrangler scripts',
    'npx cf deploy --dry-run',
    'npx wrangler whoami',
  ]) {
    expect(call('owner', command, 'Bash', true)).toBeNull();
    expect(call('owner', command)).toBeNull();
  }
}, 60000);

it('denies gated calls when delivery status is unavailable', () => {
  const { script, call } = fixture();
  rmSync(script);
  expect(call('owner')).toBe('deny');
  for (const source of [
    '',
    'throw Error()',
    'console.log("invalid")',
    'console.log(JSON.stringify({active:false}))',
    'console.log(JSON.stringify({active:0,problem:null}))',
    'console.log(JSON.stringify({active:false,problem:"broken"}))',
    'console.log(JSON.stringify({active:false,problem:null})); process.exitCode=1',
    'process.on("SIGTERM",()=>{}); setTimeout(()=>{},10000)',
  ]) {
    writeFileSync(script, source);
    expect(call('owner', 'npm run deploy', 'Bash', true)).toBe('deny');
  }
  expect(call('owner', 'git status')).toBeNull();
}, 60000);
