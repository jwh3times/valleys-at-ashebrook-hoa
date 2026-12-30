import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempDisposableSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import {
  hookConfirmationReason,
  productionConfirmationReason,
} from '../../scripts/require-production-confirmation';

const throughTool = (tool_name: string, command: string): string | null =>
  hookConfirmationReason({ tool_name, tool_input: { command } });

describe('production confirmation hook', () => {
  it('is registered for every tool, without the blanket npm-run approval it guards', () => {
    const settings = JSON.parse(
      readFileSync(
        path.resolve(process.cwd(), '.claude/settings.json'),
        'utf8',
      ),
    ) as {
      permissions: { allow: string[] };
      hooks: {
        PreToolUse: Array<{
          matcher: string;
          hooks: Array<{ command: string }>;
        }>;
      };
    };

    expect(settings.permissions.allow).not.toContain('Bash(npm run:*)');
    expect(settings.hooks.PreToolUse).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          matcher: '*',
          hooks: expect.arrayContaining([
            expect.objectContaining({
              command: expect.stringContaining(
                'require-production-confirmation.ts',
              ),
            }),
          ]),
        }),
      ]),
    );
  });

  // Vitest compiles TypeScript fully, but Claude Code runs the hook with Node's type stripping,
  // which rejects some syntax. Matched to every tool, a hook that fails to load blocks every call.
  it('loads and answers when run the way Claude Code runs it', () => {
    const temp = mkdtempDisposableSync(path.join(tmpdir(), 'confirmation-'));
    onTestFinished(() => temp.remove());
    const delivery = path.join(temp.path, '.git', 'deliver');
    mkdirSync(delivery, { recursive: true });
    // The guard locates the checkout from its own script path, even in a linked worktree.
    mkdirSync(path.join(temp.path, 'scripts'));
    for (const file of [
      'scripts/require-production-confirmation.ts',
      'scripts/guard.mjs',
    ]) {
      copyFileSync(file, path.join(temp.path, file));
    }

    function runHook() {
      const result = spawnSync(
        process.execPath,
        [
          '--experimental-strip-types',
          '--no-warnings',
          'scripts/require-production-confirmation.ts',
        ],
        {
          cwd: temp.path,
          timeout: 5000,
          input: JSON.stringify({
            tool_name: 'PowerShell',
            tool_input: { command: 'npm run deploy' },
          }),
          encoding: 'utf8',
        },
      );

      expect(result.error).toBeUndefined();
      expect(result.stderr).toBe('');
      expect(result.status).toBe(0);
      return JSON.parse(result.stdout);
    }

    expect(runHook()).toEqual({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason:
          'Explicit confirmation required: this command may deploy the application to production.',
      },
    });

    writeFileSync(
      path.join(delivery, 'run.json'),
      JSON.stringify({ session: 'owner' }),
    );
    expect(runHook().hookSpecificOutput.permissionDecision).toBe('deny');
  }, 15000);

  it.each([
    'npm run deploy',
    'npm run db:migrate:remote',
    'npm run secrets:put -- ANTHROPIC_API_KEY',
    'npm run corpus:import -- --commit --wipe',
    'npm run docs:dedupe -- --commit',
    'npm run docs:backfill-dates -- --apply --commit',
    'node --experimental-strip-types scripts/backfill-document-dates.ts --apply --commit',
    'npm run roster:backfill -- --remote --write --operator=operator-id',
    'npx wrangler deploy -c dist/server/wrangler.json',
    'npx --yes wrangler deploy -c dist/server/wrangler.json',
    'wrangler d1 execute DATABASE --remote --file migration.sql',
    'wrangler d1 delete DATABASE',
    'wrangler d1 time-travel restore DATABASE --bookmark=example',
    'wrangler queues delete hoa-events',
    'wrangler vectorize delete hoa-documents',
    'wrangler pages project delete resident-site',
    'wrangler future-resource mutate production',
    'node --experimental-strip-types scripts/put-secret.ts EMAIL_API_KEY',
    'npm --silent run deploy',
    'npm --prefix . run deploy',
    'npm -C . run deploy',
    'npm --workspace x run deploy',
    'npm --prefix . run db:migrate:remote',
    'npm --prefix . run secrets:put -- KEY',
    'npm --prefix . run corpus:import -- --commit',
    'npm --prefix . run roster:backfill -- --remote --write --operator=operator-id',
    'npm run -w x deploy',
    'npm run --workspace x db:migrate:remote',
    'npm run-script deploy',
    'npm rum deploy',
    'npm urn deploy',
    'npm ur deploy',
    'npm run-s deploy',
    'npm runScript deploy',
    // npm reads every word after a bare `--` as positional, so the script can follow it.
    'npm run -- deploy',
    'npm -- run deploy',
    'npm --prefix . -- run deploy',
    'npm run -w x -- deploy',
    'npm run-script -- db:migrate:remote',
    'npm run -- secrets:put KEY',
    'npm run -- corpus:import --commit',
    'npm run -- roster:backfill --remote --write --operator=operator-id',
    'npm -- install-scripts approve esbuild',
    'npm install-scripts approve esbuild',
    'npm --silent install-scripts approve esbuild',
    'npm ci && npm install-scripts approve esbuild',
    'npm approve-scripts esbuild',
    'npm approve-scripts --all',
    'npm ci --dangerously-allow-all-scripts',
    'npm update --dangerously-allow-all-scripts=true',
    'npm exec --allow-scripts=canvas example-package',
    'npm exec --allow-scripts canvas example-package',
    'npx --dangerously-allow-all-scripts example-package',
    'npx --allow-scripts=canvas example-package',
    'npm pkg set allowScripts.esbuild=true',
    'npm --prefix vendor/astro-check-ts6 install-scripts approve esbuild',
    'export npm_config_dangerously_allow_all_scripts=true && npm ci',
    'NPM_CONFIG_ALLOW_SCRIPTS=canvas npm exec example-package',
    'npm config set allow-scripts=canvas --location=user',
    'npm config set dangerously-allow-all-scripts true',
    'npm_config_dangerously_allow_all_scripts=true npm ci',
  ])('requires confirmation for %s', (command) => {
    expect(productionConfirmationReason(command)).not.toBeNull();
  });

  it.each([
    'npm run deploy:check',
    'npm run corpus:import',
    'npm run docs:backfill-dates',
    'npm run docs:backfill-dates -- --apply',
    'npm run roster:backfill -- --remote',
    'npx wrangler d1 migrations list DATABASE --remote',
    'npx wrangler d1 list',
    'npx wrangler d1 export DATABASE --local --output backup.sql',
    'npx wrangler tail resident-site',
    'npx wrangler deploy --dry-run',
    'npx wrangler vectorize query hoa-documents --vector "[0.1, 0.2]"',
    'npm ci',
    'npm test',
    'npm --prefix . run deploy:check',
    'npm run -w x test',
    'npm run lint -- deploy',
    'npm run-script deploy:check',
  ])(
    'does not prompt for read-only, local, or verification work: %s',
    (command) => {
      expect(productionConfirmationReason(command)).toBeNull();
    },
  );

  // An export returns the whole database, far more resident data than a query (#910).
  const EXPORT_D1 = 'export the production D1 database';
  it.each([
    'npx wrangler d1 export DATABASE --remote --output backup.sql',
    'npx wrangler d1 export DATABASE --output backup.sql',
    'npx wrangler d1 export DATABASE --local --remote --output backup.sql',
    'timeout 60 npx wrangler@latest d1 export DATABASE --remote',
  ])('requires confirmation for the database export %s', (command) => {
    expect(productionConfirmationReason(command)).toBe(EXPORT_D1);
    expect(throughTool('PowerShell', command)).toBe(EXPORT_D1);
  });

  // Cloudflare's `cf` CLI is classified the way Wrangler is: deny-by-default, with a read-only
  // allowlist (#870).
  const WORKER_DEPLOYMENT = 'change or remove a production Worker deployment';
  const WORKER_VERSION = 'upload a new production Worker version';
  const WORKER_SECRETS = 'change production Worker secrets';
  const PRODUCTION_D1 = 'write or migrate production D1';
  const UNCLASSIFIED =
    'perform a Cloudflare management operation that is not classified as read-only';
  it.each([
    ['cf deploy', WORKER_DEPLOYMENT],
    ['cf deploy --prebuilt --mode production', WORKER_DEPLOYMENT],
    ['cf previews deploy --prebuilt', WORKER_DEPLOYMENT],
    [
      'cf workers deployments create --worker resident-site --strategy percentage',
      WORKER_DEPLOYMENT,
    ],
    ['cf workers triggers deploy --prebuilt', WORKER_DEPLOYMENT],
    ['cf workers delete resident-site --force', WORKER_DEPLOYMENT],
    // A resource named like a read-only verb is still the resource.
    ['cf workers delete list', WORKER_DEPLOYMENT],
    ['cf workers versions create --prebuilt --mode production', WORKER_VERSION],
    [
      'cf workers secrets update API_KEY --worker resident-site',
      WORKER_SECRETS,
    ],
    ['cf workers secrets delete API_KEY', WORKER_SECRETS],
    ['cf workers secrets bulk-edit --worker resident-site', WORKER_SECRETS],
    ['cf workers secrets list --worker resident-site', UNCLASSIFIED],
    ['cf workers secrets get API_KEY --worker resident-site', UNCLASSIFIED],
    ['cf d1 raw example-database-id --sql "DELETE FROM lots"', PRODUCTION_D1],
    ['cf d1 query example-database-id --sql "SELECT 1"', PRODUCTION_D1],
    ['cf d1 migrations apply example-database-id', PRODUCTION_D1],
    ['cf d1 delete example-database-id', UNCLASSIFIED],
    ['cf kv keys put KEY value --namespace-id example', UNCLASSIFIED],
    ['cf kv bulk delete keys.json --namespace-id example', UNCLASSIFIED],
    ['cf r2 objects put docs/report.pdf --file report.pdf', UNCLASSIFIED],
    ['cf r2 objects bulk-delete --bucket-name docs', UNCLASSIFIED],
    ['cf r2 buckets delete docs', UNCLASSIFIED],
    // A local write that also names the remote resource writes production.
    [
      'cf d1 raw example-database-id --sql "DELETE FROM lots" --local --remote',
      PRODUCTION_D1,
    ],
    [
      'cf d1 migrations apply example-database-id --remote --local',
      PRODUCTION_D1,
    ],
    ['cf kv keys put KEY value --local --remote', UNCLASSIFIED],
    ['cf r2 objects put docs/x --file x --local --remote', UNCLASSIFIED],
    [
      'cf d1 raw example-database-id --sql "DELETE FROM lots" --local --remote=true',
      PRODUCTION_D1,
    ],
    [
      'cf d1 raw example-database-id --sql "DELETE FROM lots" --local -- --remote',
      PRODUCTION_D1,
    ],
    ['cf dev --remote', UNCLASSIFIED],
    ['cf dev --remote-bindings', UNCLASSIFIED],
    // A flag turned back off no longer counts.
    ['cf deploy --dry-run --no-dry-run', WORKER_DEPLOYMENT],
    [
      'cf d1 raw example-database-id --sql "DELETE FROM lots" --local --no-local',
      PRODUCTION_D1,
    ],
    // `--local` reaches only the resources local development provides.
    ['cf workers delete resident-site --local', WORKER_DEPLOYMENT],
    ['cf d1 delete example-database-id --local', UNCLASSIFIED],
    ['cf d1 migrations create example-database-id --local', UNCLASSIFIED],
    ['cf kv namespaces delete example --local', UNCLASSIFIED],
    ['cf r2 buckets delete docs --local', UNCLASSIFIED],
    // After a bare `--`, a flag is not cf's own.
    ['cf deploy -- --dry-run', WORKER_DEPLOYMENT],
    ['cf deploy -- --help', WORKER_DEPLOYMENT],
    // Deny-by-default: a command nobody has classified yet asks.
    ['cf observability tail --worker resident-site', UNCLASSIFIED],
    ['cf future-product mutate production', UNCLASSIFIED],
    ['cf auth login', UNCLASSIFIED],
    // The package's second command name, and the program however it is spelled.
    ['cloudflare deploy', WORKER_DEPLOYMENT],
    ['cf.cmd deploy', WORKER_DEPLOYMENT],
    ['./node_modules/.bin/cf deploy', WORKER_DEPLOYMENT],
    // Inside compound commands and under npx, npm exec and shell wrappers.
    ['npm run check && cf deploy', WORKER_DEPLOYMENT],
    ['npm run check\ncf workers versions create --prebuilt', WORKER_VERSION],
    ['cf deploy&', WORKER_DEPLOYMENT],
    ['(cf deploy)', WORKER_DEPLOYMENT],
    ['npx cf deploy', WORKER_DEPLOYMENT],
    ['npx --yes cf deploy --prebuilt', WORKER_DEPLOYMENT],
    // A package spec with a version names the same program.
    ['npx cf@latest deploy', WORKER_DEPLOYMENT],
    ['npx cloudflare@1.0.0 workers secrets update API_KEY', WORKER_SECRETS],
    ['npm exec cf@latest -- deploy', WORKER_DEPLOYMENT],
    ['npm exec cf -- deploy', WORKER_DEPLOYMENT],
    ['npm exec -- cf workers secrets update API_KEY', WORKER_SECRETS],
    ['bash -c "cf deploy"', WORKER_DEPLOYMENT],
  ])('requires confirmation for the cf command %j', (command, reason) => {
    expect(productionConfirmationReason(command)).toBe(reason);
  });

  // A package spec with a version names Wrangler as it names `cf`: before this, `npx wrangler@latest
  // deploy` reached production with no prompt.
  it.each([
    ['npx wrangler@latest deploy', WORKER_DEPLOYMENT],
    ['npx wrangler@4 deploy -c dist/server/wrangler.json', WORKER_DEPLOYMENT],
    ['npx --yes wrangler@4.173.1 rollback', WORKER_DEPLOYMENT],
    ['npm exec wrangler@latest -- deploy', WORKER_DEPLOYMENT],
    ['npm exec wrangler -- deploy', WORKER_DEPLOYMENT],
    [
      'npx wrangler@latest versions deploy',
      'change the production Worker version',
    ],
    [
      'npx wrangler@latest d1 migrations apply ashebrook-hoa --remote',
      PRODUCTION_D1,
    ],
    ['npx wrangler@4 secret put EMAIL_API_KEY', WORKER_SECRETS],
    ['npx wrangler@latest future-resource mutate production', UNCLASSIFIED],
    ['WRANGLER.CMD deploy', WORKER_DEPLOYMENT],
    ['npm run check && npx wrangler@latest deploy', WORKER_DEPLOYMENT],
  ])(
    'requires confirmation for the versioned Wrangler command %j',
    (command, reason) => {
      expect(productionConfirmationReason(command)).toBe(reason);
    },
  );

  it.each([
    'npx wrangler@latest --version',
    'npx wrangler@4 deploy --dry-run',
    'npx wrangler@latest d1 migrations list DATABASE --remote',
    'npm exec wrangler@latest -- d1 migrations apply ashebrook-hoa --local',
    'cat wrangler.toml',
    // A scoped package name never names the program: this reads the registry.
    'npm view @cloudflare/wrangler version',
  ])(
    'does not prompt for a read-only versioned Wrangler command: %s',
    (command) => {
      expect(productionConfirmationReason(command)).toBeNull();
    },
  );

  it.each([
    'cf',
    'cf --help',
    'cf -h',
    'cf --version',
    'cf -v',
    'cf deploy --help',
    'cf workers secrets update --help',
    'cf deploy --dry-run',
    'cf deploy --prebuilt --mode production --dry-run',
    'cf workers versions create --prebuilt --dry-run',
    'cf build',
    'cf build --mode production',
    'cf dev',
    'cf dev -- --port 8788 --host 127.0.0.1',
    'cf workers types',
    'cf workers check --prebuilt',
    'cf whoami',
    'cf auth whoami',
    'cf cli search "create a D1 database"',
    'cf schema d1 create',
    'cf docs search "proxy a DNS record"',
    'cf d1 migrations list example-database-id',
    'cf d1 list',
    'cf d1 get example-database-id',
    'cf kv namespaces list',
    'cf kv keys list --namespace-id example',
    'cf kv keys get KEY --namespace-id example',
    'cf kv bulk get keys.json --namespace-id example',
    'cf r2 buckets list',
    'cf r2 objects list --bucket-name docs',
    'cf r2 objects get docs/report.pdf',
    'cf workers list',
    'cf workers get resident-site',
    'cf workers versions list --worker resident-site',
    'cf workers deployments list --worker resident-site',
    // `--local` writes the local simulation, never the Cloudflare API.
    'cf d1 raw example-database-id --sql "DELETE FROM lots" --local',
    'cf d1 migrations apply example-database-id --local',
    'cf kv keys put KEY value --local',
    'cf kv keys delete KEY --local',
    'cf kv bulk put keys.json --local',
    'cf r2 objects put docs/report.pdf --file report.pdf --local',
    'cf r2 objects bulk-delete --bucket-name docs --local',
    'npx cf d1 list',
    'npx cf deploy --dry-run',
    'npx cf@latest d1 list',
    'npm exec cf -- d1 migrations apply example-database-id --local',
    'cloudflare whoami',
  ])('does not prompt for a read-only or local cf command: %s', (command) => {
    expect(productionConfirmationReason(command)).toBeNull();
  });

  // npm 12 blocks every dependency's install scripts until they are approved, so changing the
  // dependency tree runs no dependency code; approving the scripts is what is gated (#586).
  it.each([
    'npm install',
    'npm install example-package',
    'npm --silent install example-package',
    'npm i example-package',
    'npm add example-package',
    'npm update',
    'npm uninstall example-package',
    'npm install-scripts ls',
    'npm install-scripts deny esbuild',
    'npm approve-scripts --allow-scripts-pending',
    'npm deny-scripts esbuild',
    'npm config get allow-scripts',
    'npm config delete allow-scripts',
    'npm ci --no-dangerously-allow-all-scripts',
    'npm install example-allow-scripts',
    'npm test -- -t "allow-scripts"',
    'npm run lint -- --allow-scripts',
    'npm pkg get allowScripts',
  ])(
    'does not prompt for dependency changes that leave install scripts blocked: %s',
    (command) => {
      expect(productionConfirmationReason(command)).toBeNull();
    },
  );

  // The shell runs each of these, so each prompts with its gate's reason (#591).
  const DEPLOY = 'deploy the application to production';
  const DYNAMIC_SCRIPT = 'run an npm script whose name the hook cannot read';
  it.each([
    // A newline separates commands, and a backslash before it continues the line.
    ['npm run check\nnpm run deploy', DEPLOY],
    ['npm run check\r\nnpm run deploy', DEPLOY],
    ['git status\n# check first\nnpm run deploy', DEPLOY],
    ['npm run check \\\n  && npm run deploy', DEPLOY],
    // Operators and redirections need no surrounding space.
    ['npm run deploy&', DEPLOY],
    ['npm run deploy>log', DEPLOY],
    ['npm run deploy<input', DEPLOY],
    ['npm run deploy &>log', DEPLOY],
    ['npm run deploy 2>&1', DEPLOY],
    ['npm run db:migrate:remote>log', 'apply migrations to production D1'],
    [
      'npm run corpus:import -- --commit>log',
      'write or clean-replace production document data',
    ],
    ['npx wrangler deploy&', 'change or remove a production Worker deployment'],
    [
      'node --experimental-strip-types scripts/put-secret.ts KEY&',
      'invoke a production-mutating operator script directly',
    ],
    ['(npm run deploy)', DEPLOY],
    ['npm run check && (npm run deploy)', DEPLOY],
    ['{ npm run deploy; }', DEPLOY],
    [
      '(npm install-scripts approve esbuild)',
      'let dependency install scripts run while production credentials are available',
    ],
    // Quotes and backslashes join into one word, as the shell joins them.
    ['npm run de"ploy"', DEPLOY],
    ["npm run 'de'ploy", DEPLOY],
    ['npm run d\\eploy', DEPLOY],
    ["npm run $'deploy'", DEPLOY],
    // Substitutions run wherever the shell expands them.
    ['echo $(npm run deploy)', DEPLOY],
    ['echo `npm run deploy`', DEPLOY],
    ['echo "$(npm run deploy)"', DEPLOY],
    ['echo "`npm run deploy`"', DEPLOY],
    ['echo "$(echo "$(npm run deploy)")"', DEPLOY],
    ['result=$(npm run deploy)', DEPLOY],
    ['cat <(npm run deploy)', DEPLOY],
    ['cat <<EOF\n$(npm run deploy)\nEOF', DEPLOY],
    // Shell wrappers run their string, and a shell with no command string reads its input.
    ['bash -c "npm run deploy"', DEPLOY],
    ['sh -c "npm run deploy"', DEPLOY],
    ['bash -lc "npm run deploy"', DEPLOY],
    ['eval "npm run deploy"', DEPLOY],
    ['cmd //c "npm run deploy"', DEPLOY],
    ['pwsh -Command "npm run deploy"', DEPLOY],
    [
      'pwsh -EncodedCommand bgBwAG0AIAByAHUAbgAgAGQAZQBwAGwAbwB5AA==',
      'run an encoded PowerShell command the hook cannot read',
    ],
    ['echo "npm run deploy" | bash', DEPLOY],
    ["printf 'npm run deploy\\n' | sh", DEPLOY],
    ["bash <<'EOF'\nnpm run deploy\nEOF", DEPLOY],
    ['bash -s <<<"npm run deploy"', DEPLOY],
    ["cat <<'EOF' | bash\nnpm run deploy\nEOF", DEPLOY],
    // A substitution's output is run when a shell runs it as code or as the program's name.
    ['bash -c "$(cat <<\'EOF\'\nnpm run deploy\nEOF\n)"', DEPLOY],
    ['eval "$(echo npm run deploy)"', DEPLOY],
    ['source <(echo npm run deploy)', DEPLOY],
    ['bash <(echo npm run deploy)', DEPLOY],
    ['$(which npm) run deploy', DEPLOY],
    // Every Bash-like shell, and a shell behind a prefix command or a pipe in any form.
    ['ksh -c "npm run deploy"', DEPLOY],
    ['ash -c "npm run deploy"', DEPLOY],
    ["timeout 60 bash <<'EOF'\nnpm run deploy\nEOF", DEPLOY],
    ["nice -n 5 bash <<'EOF'\nnpm run deploy\nEOF", DEPLOY],
    ["env -u HOME bash <<'EOF'\nnpm run deploy\nEOF", DEPLOY],
    ['echo "npm run deploy" |\nbash', DEPLOY],
    ['echo "npm run deploy" | (bash)', DEPLOY],
    ['echo "npm run deploy" | timeout 5 bash', DEPLOY],
    ["sh < <(printf 'npm run deploy')", DEPLOY],
    ['bash /dev/stdin <<<"npm run deploy"', DEPLOY],
    ['source /dev/stdin <<<"npm run deploy"', DEPLOY],
    // Brace expansion names the script; a substitution or variable hides it.
    ['npm run {deploy,check}', DEPLOY],
    ['npm run $(echo deploy)', DYNAMIC_SCRIPT],
    ['npm run `echo deploy`', DYNAMIC_SCRIPT],
    ['npm run "$SCRIPT"', DYNAMIC_SCRIPT],
    ['npm run ${SCRIPT:-deploy}', DYNAMIC_SCRIPT],
    // In double quotes and heredoc bodies, `$"` and `$'` are plain text, not quoting.
    ['grep -q "deploy$" notes.txt && npm run deploy && echo "done"', DEPLOY],
    ['echo "total: 5$" ; npm run deploy ; echo "ok"', DEPLOY],
    ['echo "a$\'b" ; npm run deploy ; echo "c\'d"', DEPLOY],
    ["cat <<EOF\n$'x $(npm run deploy) y'\nEOF", DEPLOY],
    // Arithmetic is not a heredoc.
    ['echo $((1<<2))\nnpm run check\nnpm run deploy', DEPLOY],
    ['(( x = 1 << 2 ))\nnpm run deploy', DEPLOY],
    // Text the reader cannot parse is read as the hook read every command before #591, and the
    // shell still runs each complete line before the one it cannot parse.
    ['npm run deploy "unterminated', DEPLOY],
    ['cat <<EOF\nnpm run deploy', DEPLOY],
    ["npm run check\nnpm run deploy\necho it's done", DEPLOY],
    ['npm run check\nnpm run deploy\necho "oops', DEPLOY],
  ])('requires confirmation in shell syntax for %j', (command, reason) => {
    expect(productionConfirmationReason(command)).toBe(reason);
  });

  // A throw blocks the tool call, and a slow answer may outlast the hook's timeout.
  it.each([
    ['nested wrappers', `${'eval '.repeat(40)}true; npm run deploy`],
    ['nested shells', `${'sh -c '.repeat(40)}"npm run deploy"`],
    ['many words', `echo ${'word '.repeat(40_000)}; npm run deploy`],
    [
      'nested substitutions as the program',
      `${'$('.repeat(40)}echo npm${')'.repeat(40)} run deploy`,
    ],
    [
      'nested substitutions given to eval',
      `eval ${'"$(echo '.repeat(20)}x${')"'.repeat(20)}; npm run deploy`,
    ],
    [
      'many pipes into a shell',
      `${Array.from({ length: 200 }, () => 'echo "a b" | bash').join('\n')}\nnpm run deploy`,
    ],
    [
      'deeply nested subshells',
      `${'( '.repeat(5_000)}npm run deploy${' )'.repeat(5_000)}`,
    ],
    [
      'many loops',
      `${'for s in a b; do npm run $s; done; '.repeat(5_000)}npm run deploy`,
    ],
    [
      'deeply nested loops',
      `${'for s in a b; do '.repeat(3_000)}npm run lint; ${'done; '.repeat(3_000)}npm run deploy`,
    ],
    [
      'a long word before a loop',
      `echo '${'a['.repeat(50_000)}'; for s in a; do npm run $s; done; npm run deploy`,
    ],
    [
      'a long sed script',
      `sed '${' '.repeat(100_000)}x' f; sed '${'1p;'.repeat(20_000)}x' f; npm run deploy`,
    ],
  ])('answers quickly without throwing for %s', (_shape, command) => {
    const start = performance.now();
    expect(productionConfirmationReason(command)).toBe(DEPLOY);
    expect(performance.now() - start).toBeLessThan(1_000);
  });

  it.each([
    [
      'nested loops',
      `${"foreach ($s in 'a') { ".repeat(1_000)}npm run lint${' }'.repeat(1_000)}; npm run deploy`,
    ],
    [
      'many loops',
      `${"foreach ($s in 'a','b') { npm run $s }; ".repeat(3_000)}npm run deploy`,
    ],
  ])(
    'answers quickly without throwing through PowerShell for %s',
    (_shape, command) => {
      const start = performance.now();
      expect(throughTool('PowerShell', command)).toBe(DEPLOY);
      expect(performance.now() - start).toBeLessThan(1_000);
    },
  );

  // The shell passes these along as data and runs nothing in them (#591).
  it.each([
    'git commit -m "npm run deploy now prompts"',
    "git commit -m 'npm run deploy now prompts'",
    'echo "npm run deploy"',
    'echo "npm run deploy" > notes.md',
    "echo 'npm run deploy; npm run db:migrate:remote'",
    "echo '$(npm run deploy)'",
    "cat > f.md <<'EOF'\nnpm run deploy\nEOF",
    'cat > f.md <<EOF\nnpm run deploy\nEOF',
    "cat <<'EOF'\n$(npm run deploy)\nEOF",
    'cat <<\\EOF\n`npm run deploy`\nEOF',
    "git commit -F - <<'EOF'\nfix the hook\n\nnpm run deploy now prompts\nEOF",
    'gh pr create --body "$(cat <<\'EOF\'\nnpm run deploy now prompts\nEOF\n)"',
    'gh issue create --body "Run npm run corpus:import -- --commit to replace the corpus"',
    'npm run check # then npm run deploy',
    'grep -n "bash -c" scripts/example.sh',
    'npm run deploy:check 2>&1',
    'git commit -m "cf deploy now prompts"',
    'npm view @astrojs/cloudflare version',
    'ls node_modules/.bin/cf',
  ])('does not prompt for text passed as data: %j', (command) => {
    expect(productionConfirmationReason(command)).toBeNull();
  });

  // The hook judges what a command runs, not what it mentions (#910): each command that only reads
  // or searches passes, beside a partner that runs the same tool or script and still asks.
  const OPERATOR_SCRIPT =
    'invoke a production-mutating operator script directly';
  it.each([
    [
      'ls node_modules/cf node_modules/cf/dist',
      'node_modules/cf node_modules/cf/dist',
      UNCLASSIFIED,
    ],
    ['ls node_modules/wrangler | head -40', 'npx wrangler', UNCLASSIFIED],
    ['grep wrangler wrangler.toml', 'npx wrangler wrangler.toml', UNCLASSIFIED],
    [
      'grep -rln "previewUrls" node_modules/cf node_modules/wrangler --include=*.js 2>/dev/null',
      'npx cf previews deploy',
      WORKER_DEPLOYMENT,
    ],
    [
      'rg -n deploy node_modules/wrangler',
      'npx wrangler deploy',
      WORKER_DEPLOYMENT,
    ],
    [
      'cat scripts/put-secret.ts',
      'node --experimental-strip-types scripts/put-secret.ts KEY',
      OPERATOR_SCRIPT,
    ],
    [
      'head -20 scripts/put-secret.ts; tail -5 scripts/put-secret.ts; wc -l scripts/put-secret.ts',
      'node scripts/put-secret.ts KEY',
      OPERATOR_SCRIPT,
    ],
    [
      "sed -n '1,40p' scripts/put-secret.ts",
      "sed '1e node scripts/put-secret.ts KEY' notes.txt",
      OPERATOR_SCRIPT,
    ],
    [
      "sed -n -e '/wipe/,/^}/p' -e '$p' scripts/put-secret.ts",
      'tsx scripts/put-secret.ts KEY',
      OPERATOR_SCRIPT,
    ],
    [
      'grep -n -e "--commit" -e wipe scripts/import-corpus.ts',
      'node scripts/import-corpus.ts --commit --wipe',
      OPERATOR_SCRIPT,
    ],
    [
      'find node_modules/wrangler -name "*.d.ts"',
      'find . -maxdepth 0 -exec npx wrangler deploy ;',
      WORKER_DEPLOYMENT,
    ],
    ['which cf cloudflare', '$(which cf) deploy', WORKER_DEPLOYMENT],
    [
      'gh issue list --search "wrangler" --state open',
      'gh issue list --search "$(npx wrangler deploy)"',
      WORKER_DEPLOYMENT,
    ],
    [
      'gh issue list --search wrangler',
      'gh issue list && wrangler deploy',
      WORKER_DEPLOYMENT,
    ],
    [
      'gh pr list --search cf --state all',
      'gh pr list | cat && cf deploy',
      WORKER_DEPLOYMENT,
    ],
    [
      'gh search issues wrangler --owner example',
      'gh search issues x; wrangler deploy',
      WORKER_DEPLOYMENT,
    ],
    // Piped into a program that reads the text as data.
    [
      'cat scripts/put-secret.ts | node -e "process.stdin.resume()"',
      'cat scripts/put-secret.ts | node -',
      OPERATOR_SCRIPT,
    ],
    [
      'cat scripts/put-secret.ts | node count.mjs',
      'cat scripts/put-secret.ts | node',
      OPERATOR_SCRIPT,
    ],
    // Behind keywords, assignments and in substitutions, where the shell runs a command too.
    [
      'if grep -q wrangler package.json; then echo yes; fi',
      'if npx wrangler deploy; then echo yes; fi',
      WORKER_DEPLOYMENT,
    ],
    [
      'echo "$(LC_ALL=C grep -c wrangler package.json)"',
      'echo "$(CI=1 npx wrangler deploy)"',
      WORKER_DEPLOYMENT,
    ],
    [
      'grep -rl wrangler src | xargs -n 1 cat',
      'grep -rl x docs | xargs npx wrangler deploy',
      WORKER_DEPLOYMENT,
    ],
    [
      '/usr/bin/grep wrangler package.json',
      './grep wrangler package.json',
      UNCLASSIFIED,
    ],
  ])('passes %j, which reads, but asks for %j', (reads, runs, reason) => {
    expect(productionConfirmationReason(reads)).toBeNull();
    expect(productionConfirmationReason(runs)).toBe(reason);
  });

  // npm's package queries read the registry or the installed tree, and an install is judged by the
  // install-script rule: neither runs the package it names (#910).
  it.each([
    [
      'npm view wrangler peerDependencies',
      'npm exec wrangler deploy',
      WORKER_DEPLOYMENT,
    ],
    [
      'npm view wrangler@4.176.0 peerDependencies --json | head -12',
      'npx wrangler@4.176.0 rollback',
      WORKER_DEPLOYMENT,
    ],
    [
      'npm ls @cloudflare/vite-plugin miniflare wrangler undici 2>&1 | head',
      'npm ls && npx wrangler future-resource mutate production',
      UNCLASSIFIED,
    ],
    [
      'npm install -D wrangler@^4.171.0 @cloudflare/vitest-plugin@^1.10.3',
      'npm install --allow-scripts=wrangler wrangler',
      'let dependency install scripts run while production credentials are available',
    ],
    [
      'npm install -D cf@^1.3.0 @cloudflare/vitest-plugin 2>&1 | tail -15',
      'npm install --dangerously-allow-all-scripts cf@^1.3.0',
      'let dependency install scripts run while production credentials are available',
    ],
    [
      'npm uninstall wrangler',
      'npm_config_allow_scripts=wrangler npm install wrangler',
      'let dependency install scripts run while production credentials are available',
    ],
    [
      'npm update wrangler cf',
      'npm x cf workers delete resident-site',
      WORKER_DEPLOYMENT,
    ],
    // The command is npm's first word: after a flag, it may be that flag's value.
    [
      'npm view wrangler --prefix view',
      'npm --prefix view exec wrangler deploy',
      WORKER_DEPLOYMENT,
    ],
    ['npm ls wrangler', './npm ls wrangler', UNCLASSIFIED],
  ])('passes %j, a package command, but asks for %j', (names, runs, reason) => {
    expect(productionConfirmationReason(names)).toBeNull();
    expect(productionConfirmationReason(runs)).toBe(reason);
  });

  // A listed program's text can still be run: by what it is piped into, or as a program's name.
  it.each([
    ['cat scripts/put-secret.ts | node', OPERATOR_SCRIPT],
    [
      'cat scripts/put-secret.ts | node --experimental-strip-types - KEY',
      OPERATOR_SCRIPT,
    ],
    ['cat scripts/put-secret.ts | node --import tsx', OPERATOR_SCRIPT],
    ['node < <(cat scripts/put-secret.ts)', OPERATOR_SCRIPT],
    ['node <<<"$(cat scripts/put-secret.ts)"', OPERATOR_SCRIPT],
    ['cat scripts/put-secret.ts | bash', OPERATOR_SCRIPT],
    ['ls scripts/put-secret.ts | xargs node', OPERATOR_SCRIPT],
    [
      'ls node_modules/.bin/wrangler | while read -r w; do "$w" deploy; done',
      UNCLASSIFIED,
    ],
    ['cat $(npx wrangler deploy)', WORKER_DEPLOYMENT],
    ['grep x <(npx wrangler deploy)', WORKER_DEPLOYMENT],
    ['rg --pre wrangler deploy', WORKER_DEPLOYMENT],
    // A prefix's flag may take the next word, so `cat` here is a user and `wrangler` the program.
    ['sudo -u cat wrangler deploy', WORKER_DEPLOYMENT],
    // Text no shell can parse keeps the reading that never loses a prompt.
    ['cat wrangler deploy "unterminated', WORKER_DEPLOYMENT],
    // A program not on the list keeps its reading, and so does a write through one that is.
    ['git add scripts/put-secret.ts', OPERATOR_SCRIPT],
    ['gh issue create --title wrangler', UNCLASSIFIED],
    ['find node_modules/wrangler -delete', UNCLASSIFIED],
    ['find node_modules/wrangler -fprint out.txt', UNCLASSIFIED],
    ['find node_modules/wrangler -fls out.txt', UNCLASSIFIED],
    ["find . -maxdepth 0 -ok npx wrangler deploy ';'", WORKER_DEPLOYMENT],
    ['rg --hostname-bin=wrangler x node_modules/wrangler', UNCLASSIFIED],
    ['gh pr merge 1 --subject wrangler', UNCLASSIFIED],
    ['gh search code wrangler', UNCLASSIFIED],
    ['gh repo view wrangler', UNCLASSIFIED],
    ["sed -i -n '1p' scripts/put-secret.ts", OPERATOR_SCRIPT],
    ["sed -n 'w scripts/put-secret.ts' notes.txt", OPERATOR_SCRIPT],
    ["sed -n '1p;w scripts/put-secret.ts' notes.txt", OPERATOR_SCRIPT],
    ["sed -n 'w scripts/put-secret.ts;p' notes.txt", OPERATOR_SCRIPT],
    ["sed -n -e 1p -e '1e id' scripts/put-secret.ts", OPERATOR_SCRIPT],
    ["sed -i 's/a/b/' scripts/put-secret.ts", OPERATOR_SCRIPT],
  ])('still asks for %j', (command, reason) => {
    expect(productionConfirmationReason(command)).toBe(reason);
  });

  // A loop's list written out literally names every script it runs, so each is judged as if it
  // had been written (#910).
  it.each([
    'for s in lint check; do npm run "$s"; done',
    'for s in lint check; do npm run $s; done',
    'for s in "lint" \'check\'; do npm run -s "${s}" > "$D/$s.log" 2>&1; echo "$s=$?"; done',
    'for s in lint check\ndo\n  npm run "$s" || exit 1\ndone',
    'for s in {lint,check}; do npm run "$s" | tail -3; done',
    'for s in format sync:agents; do npm run "$s:check"; done',
    'cd app && ( npm test; for s in lint check; do npm run "$s"; done; npm test ) & wait',
    // Two loops, one after the other or nested, each with its own list.
    'for s in lint; do npm run $s; done; for s in check; do npm run $s; done',
    'for w in a b; do for s in lint check; do npm run "$s" -w "$w"; done; done',
    'for s in lint; do while read -r line; do echo "$line"; done < f; npm run $s; done',
    // A `.` that is an argument runs nothing, unlike the command `.`.
    'for s in lint check; do grep -r "$s" . ; npm run "$s"; done',
    // A gated script's name that the loop passes to another command is not run.
    'for s in deploy check; do echo "$s"; npm run lint; done',
  ])('passes a loop over ungated npm scripts: %j', (command) => {
    expect(productionConfirmationReason(command)).toBeNull();
  });

  it.each([
    // A gated script anywhere in the list.
    ['for s in lint check deploy; do npm run "$s"; done', DEPLOY],
    ['for s in deploy; do npm run ${s}; done', DEPLOY],
    ['for s in {lint,deploy}; do npm run "$s"; done', DEPLOY],
    [
      'for s in lint db:migrate; do npm run "$s:remote"; done',
      'apply migrations to production D1',
    ],
    [
      'for a in lint; do for s in check deploy; do npm run $s; done; done',
      DEPLOY,
    ],
    [
      'for s in lint; do npm run $s; done; for s in deploy; do npm run $s; done',
      DEPLOY,
    ],
    [
      'for s in docs:import; do for f in --dry --commit; do npm run "$s" -- "$f"; done; done',
      'write or clean-replace production document data',
    ],
    // A list that is computed, or not all plain words.
    ['for s in $(cat scripts.txt); do npm run "$s"; done', DYNAMIC_SCRIPT],
    ['for s in lint $MORE; do npm run "$s"; done', DYNAMIC_SCRIPT],
    ['for s in *; do npm run "$s"; done', DYNAMIC_SCRIPT],
    ['for s in "-w x deploy"; do npm run $s; done', DYNAMIC_SCRIPT],
    ['for s; do npm run "$s"; done', DYNAMIC_SCRIPT],
    // More values than the hook works through.
    [
      `for s in ${Array.from({ length: 65 }, (_, i) => `lint${i}`).join(' ')}; do npm run "$s"; done`,
      DYNAMIC_SCRIPT,
    ],
    // Text that ends before its loop does.
    ['for s in lint; do npm run "$s"', DYNAMIC_SCRIPT],
    ['while read -r s; do npm run "$s"; done < scripts.txt', DYNAMIC_SCRIPT],
    ['select s in lint check; do npm run "$REPLY"; done', DYNAMIC_SCRIPT],
    // A variable changed inside the loop.
    ['for s in lint; do s=deploy; npm run "$s"; done', DYNAMIC_SCRIPT],
    ['for s in lint; do s+=x; npm run "$s"; done', DYNAMIC_SCRIPT],
    ['for s in lint; do read -r s; npm run "$s"; done', DYNAMIC_SCRIPT],
    [
      'for s in lint; do printf -v s deploy; npm run "$s"; done',
      DYNAMIC_SCRIPT,
    ],
    [
      'for s in lint; do echo "${s:=deploy}"; npm run "$s"; done',
      DYNAMIC_SCRIPT,
    ],
    ['for s in lint; do eval "s=deploy"; npm run "$s"; done', DYNAMIC_SCRIPT],
    ['for s in lint; do source vars.sh; npm run "$s"; done', DYNAMIC_SCRIPT],
    ['for s in lint; do . ./vars.sh; npm run "$s"; done', DYNAMIC_SCRIPT],
    ['for s in lint; do command eval "$X"; npm run "$s"; done', DYNAMIC_SCRIPT],
    [
      'for s in lint; do for s in $X; do :; done; npm run "$s"; done',
      DYNAMIC_SCRIPT,
    ],
    [
      'f() { s=deploy; }; for s in lint; do f; npm run "$s"; done',
      DYNAMIC_SCRIPT,
    ],
    ['IFS=:; for s in deploy:check; do npm run $s; done', DYNAMIC_SCRIPT],
    [
      'f() { read -r s; }; for s in lint; do f; npm run "$s"; done < names',
      DYNAMIC_SCRIPT,
    ],
    [
      'declare -n r=s; for s in lint; do r=deploy; npm run "$s"; done',
      DYNAMIC_SCRIPT,
    ],
    ['for s in DEPLOY; do npm run "${s,,}"; done', DYNAMIC_SCRIPT],
    ['for s in lint; do s[0]=deploy; npm run "$s"; done', DYNAMIC_SCRIPT],
    ['for s in lint *; do npm run $s; done', DYNAMIC_SCRIPT],
    [
      'f() { printf -v s deploy; }; for s in lint; do f; npm run "$s"; done',
      DYNAMIC_SCRIPT,
    ],
    [
      'f() { mapfile s; }; for s in lint; do f; npm run "$s"; done < names',
      DYNAMIC_SCRIPT,
    ],
    [
      'typeset -n r=s; for s in lint; do r=deploy; npm run "$s"; done',
      DYNAMIC_SCRIPT,
    ],
    ['declare -l s; for s in DEPLOY; do npm run "$s"; done', DYNAMIC_SCRIPT],
    // A change made two loops down.
    [
      'for s in lint; do for t in a; do for s in $X; do :; done; done; npm run "$s"; done',
      DYNAMIC_SCRIPT,
    ],
    [
      'for s in lint; do for t in a; do eval "$X"; done; npm run "$s"; done',
      DYNAMIC_SCRIPT,
    ],
    // The loop's variable outside its loop, and another variable inside it.
    ['for s in lint; do :; done; npm run "$s"', DYNAMIC_SCRIPT],
    ['npm run "$s"; for s in lint; do :; done', DYNAMIC_SCRIPT],
    ['for s in lint; do npm run "$scope"; done', DYNAMIC_SCRIPT],
    ['for s in lint; do npm run "${s:-deploy}"; done', DYNAMIC_SCRIPT],
    ['for s in lint; do npm run "$(echo $s)"; done', DYNAMIC_SCRIPT],
    ['for 1s in lint; do npm run "$1s"; done', DYNAMIC_SCRIPT],
    ['while s in lint; do npm run "$s"; done', DYNAMIC_SCRIPT],
    [
      `for s in lint; do ${'for t in a; do '.repeat(25)}unset s; ${'done; '.repeat(25)}npm run "$s"; done`,
      DYNAMIC_SCRIPT,
    ],
    // Only an npm script's name is worked out: another tool keeps its reading.
    ['for c in deploy; do npx wrangler $c; done', UNCLASSIFIED],
  ])('still asks for the loop %j', (command, reason) => {
    expect(productionConfirmationReason(command)).toBe(reason);
  });

  // A read passes only beside commands that say what they run: a launcher handed a variable, a
  // substitution or its input may be running what the read printed (#910).
  it.each([
    [
      'Bash',
      'W=$(which wrangler) && timeout 600 "$W" d1 migrations apply DATABASE --remote',
    ],
    ['Bash', 'W=$(which wrangler); bash -c "$W deploy"'],
    ['Bash', 'W=$(which wrangler); eval "$W deploy"'],
    ['Bash', 'W=$(which wrangler); node "$W" deploy'],
    ['Bash', 'W=$(which wrangler); npx "$W" deploy'],
    ['Bash', 'W=$(which wrangler); npm exec -- "$W" deploy'],
    ['Bash', 'W=$(which wrangler); sudo -u me "$W" deploy'],
    ['Bash', 'timeout 60 $(which wrangler) deploy'],
    ['Bash', 'timeout 60 `ls node_modules/.bin/wrangler` deploy'],
    ['Bash', 'W=$(which wrangler); bash -c "$W deploy ./x"'],
    ['Bash', 'F=$(ls node_modules/.bin/wrangler); npx "$D/$F" deploy'],
    ['Bash', 'W=$(which wrangler); command -p eval "$W deploy"'],
    ['Bash', 'cat scripts/put-secret.ts | node --require ./register.js'],
    ['Bash', 'cat scripts/put-secret.ts | node --title jsx'],
    ['Bash', 'cat scripts/put-secret.ts | node --title x'],
    ['Bash', 'cat scripts/put-secret.ts | node - count.mjs'],
    ['Bash', 'cat scripts/put-secret.ts | node /dev/stdin count.mjs'],
    // A prefix's flag leaves the program uncertain, so whatever follows may run it.
    ['Bash', 'W=$(which wrangler); time -p stdbuf -oL "$W" deploy'],
    ['Bash', 'W=$(which wrangler); command -p git bisect run "$W" deploy'],
    ['Bash', 'W=$(which wrangler); exec -a x "$W" deploy'],
    ['Bash', 'cat scripts/put-secret.ts | bun -'],
    ['Bash', 'cat scripts/put-secret.ts | deno run -'],
    ['Bash', 'cat scripts/put-secret.ts > copy.txt; node -e "${X}"'],
    // Programs that mostly take data, in the forms that run it.
    ['Bash', 'W=$(which wrangler); git bisect run "$W" deploy'],
    ['Bash', 'W=$(which wrangler); git -c "alias.x=!$W deploy" x'],
    ['Bash', 'W=$(which wrangler); git -C app rebase main --exec "$W deploy"'],
    ['Bash', 'W=$(which wrangler); git log --ext-diff "$W"'],
    ['Bash', 'W=$(which wrangler); gh alias set --shell x "$W deploy"'],
    ['Bash', 'W=$(which wrangler); tar xf a.tar --to-command="$W deploy"'],
    ['Bash', 'W=$(which wrangler); sed "1e $W deploy" f'],
    ['Bash', 'W=$(which wrangler); sort --compress-program="$W" f'],
    ['PowerShell', '$w = (gcm wrangler).Source; 1 | % $w deploy'],
    [
      'PowerShell',
      '$w = (gcm wrangler).Source; 1 | ForEach-Object -Process $w',
    ],
    ['PowerShell', '& (gcm wrangler) (echo deploy)'],
    // A program the hook has never heard of is taken to run what it is handed.
    ['Bash', 'W=$(which wrangler); stdbuf -oL "$W" deploy'],
    ['Bash', 'W=$(which wrangler); pnpm exec "$W" deploy'],
    ['Bash', 'W=$(which wrangler); npx cross-env A=1 "$W" deploy'],
    ['Bash', 'W=$(which wrangler); find . -maxdepth 0 -exec "$W" deploy ";"'],
    ['Bash', 'W=$(which wrangler); npm run x -- "$W" deploy'],
    ['Bash', 'W=$(which wrangler); some-new-tool "$W" deploy'],
    ['PowerShell', '$w = (gcm wrangler).Source; some-new-tool $w deploy'],
    ['Bash', 'W=$(which wrangler); op run -- "$W" deploy'],
    ['Bash', `W=$(which wrangler); timeout ${'-v '.repeat(60)}"$W" deploy`],
    ['Bash', 'ls node_modules/.bin/wrangler | xargs -I {} {} deploy'],
    ['Bash', 'cat scripts/put-secret.ts > copy.txt; node -e "$X"'],
    ['Bash', 'cat scripts/put-secret.ts > copy.txt; node -e "$(cat copy.txt)"'],
    ['Bash', 'node $(ls node_modules/.bin/wrangler) deploy'],
    ['Bash', 'cat scripts/put-secret.ts | npx tsx'],
    ['Bash', 'cat scripts/put-secret.ts | npx tsx -'],
    ['Bash', 'cat scripts/put-secret.ts | timeout -k 5 60 node -'],
    ['Bash', 'cat scripts/put-secret.ts | (cd app && node -)'],
    ['Bash', 'cat scripts/put-secret.ts | node --import ./loader.mjs -'],
    ['Bash', 'cat scripts/put-secret.ts | node -r ./register.js'],
    [
      'Bash',
      'ls scripts/put-secret.ts | while read -r f; do node "$f" KEY; done',
    ],
    ['Bash', 'ls scripts/put-secret.ts | timeout 60 xargs node'],
    ['PowerShell', "$a = @('wrangler','deploy'); npx @a"],
    [
      'PowerShell',
      "$a = @('wrangler','d1','migrations','apply','DATABASE','--remote'); & npx @a",
    ],
    ['PowerShell', "foreach ($t in 'wrangler','cf') { npx $t deploy }"],
    ['PowerShell', "foreach ($t in 'wrangler','cf') { & $t deploy }"],
    ['PowerShell', "@('wrangler','cf') | % { npx $_ deploy }"],
    ['PowerShell', '$w = (gcm wrangler).Source; Start-Process $w deploy'],
    [
      'PowerShell',
      '$w = (gcm wrangler).Source; Start-Process -FilePath $w deploy',
    ],
    [
      'PowerShell',
      '$w = Resolve-Path node_modules/.bin/wrangler; cmd /c "$w deploy"',
    ],
    ['PowerShell', '$f = (gci scripts/put-secret.ts).FullName; npx tsx $f KEY'],
    ['PowerShell', 'gci scripts/put-secret.ts | % { npx tsx $_.FullName KEY }'],
    ['PowerShell', 'gc scripts/put-secret.ts | npx tsx -'],
    ['PowerShell', '$w = (gcm wrangler).Source; . $w deploy'],
    ['PowerShell', '$w = (gcm wrangler).Source; & ($w) deploy'],
    ['PowerShell', '$w = gcm wrangler; & "$($w.Source)" deploy'],
    ['PowerShell', 'npm run "$(Get-Content name.txt)"'],
    ['PowerShell', 'npm run "db:migrate:$(Get-Content name.txt)"'],
    ['PowerShell', '$w = gcm wrangler; & (Join-Path . $w) deploy'],
  ])(
    'still asks through %s when a read may feed what runs: %s',
    (tool, command) => {
      expect(throughTool(tool, command)).not.toBeNull();
    },
  );

  it.each([
    // The launcher names its script, and what it is handed is an argument or data.
    ['Bash', 'grep wrangler package.json; node "$S/count.mjs" "$S"'],
    [
      'Bash',
      'grep wrangler package.json; timeout 60 node --import ./loader.mjs count.mjs "$F"',
    ],
    [
      'Bash',
      "grep wrangler package.json; node - <<'EOF'\nconsole.log(`x`)\nEOF",
    ],
    ['Bash', 'grep wrangler package.json; npx vitest run "$F"'],
    ['Bash', 'grep -n node "$F"; grep wrangler package.json'],
    [
      'Bash',
      'V=$(npm view wrangler version); echo "$V"; mkdir -p "$V"; [ -n "$V" ]',
    ],
    ['Bash', 'some-new-tool --all; grep wrangler package.json'],
    ['Bash', 'grep wrangler package.json; time -p some-new-tool --all'],
    [
      'Bash',
      'grep wrangler package.json; git add "$F"; git -C "$D" log -3 "$F"',
    ],
    ['Bash', 'grep wrangler package.json; gh pr edit 5 --body "$B"'],
    ['Bash', 'grep wrangler package.json; sort "$F"'],
    ['Bash', 'grep wrangler package.json; bash scripts/check.sh "$F"'],
    ['Bash', 'grep wrangler package.json; timeout 60 grep -n x "$F"'],
    ['Bash', 'grep wrangler package.json; timeout -s INT 60 grep -n x "$F"'],
    [
      'PowerShell',
      '$v = npm view wrangler version; Write-Host "$v"; if ($v) { exit 0 }',
    ],
    [
      'PowerShell',
      'gci node_modules/wrangler | % { $_.Name } | ? { $_ -like "a*" }',
    ],
    [
      'Bash',
      'grep wrangler package.json; op run --env-file=x -- node count.mjs',
    ],
    ['Bash', 'npm view wrangler --json | node -p "1"'],
    ['PowerShell', 'gci node_modules/wrangler; npx vitest run $f'],
    ['PowerShell', "$a = @('lint','check'); gci node_modules/wrangler"],
  ])(
    'passes a read through %s beside a command that names what it runs: %s',
    (tool, command) => {
      expect(throughTool(tool, command)).toBeNull();
    },
  );

  it('finds a production mutation inside a compound command', () => {
    expect(
      productionConfirmationReason('npm run check && npm run deploy'),
    ).toContain('deploy');
  });

  it('describes a direct secret deletion as a secret change', () => {
    expect(
      productionConfirmationReason('npx wrangler secret delete API_KEY'),
    ).toContain('secret');
  });

  // Every tool reaches the hook (#592): Monitor runs its command in Bash, and a tool the hook
  // does not know is read as Bash too, since over-prompting is safe and a miss is not.
  it.each(['Monitor', 'SomeFutureShellTool'])(
    'checks the command of the %s tool as Bash',
    (tool) => {
      expect(throughTool(tool, 'npm run deploy')).toBe(
        'deploy the application to production',
      );
      expect(throughTool(tool, 'npm run deploy:check')).toBeNull();
    },
  );

  // Each prompts with its gate's existing reason when run through the PowerShell tool (#592).
  it.each([
    ['npm run deploy', 'deploy the application to production'],
    ['npm.cmd run deploy', 'deploy the application to production'],
    ['NPM run deploy', 'deploy the application to production'],
    ['npm.ps1 run deploy', 'deploy the application to production'],
    ['& npm run deploy', 'deploy the application to production'],
    [
      "& 'C:\\Program Files\\nodejs\\npm.cmd' run deploy",
      'deploy the application to production',
    ],
    ['npm run check; npm run deploy', 'deploy the application to production'],
    ['npm run check\nnpm run deploy', 'deploy the application to production'],
    ['npm run check\r\nnpm run deploy', 'deploy the application to production'],
    ['npm run check && npm run deploy', 'deploy the application to production'],
    [
      'npm run check `\n  ; npm run deploy',
      'deploy the application to production',
    ],
    ['npm run de`ploy', 'deploy the application to production'],
    ["npm run 'de'ploy", 'deploy the application to production'],
    ['npm run "de"ploy', 'deploy the application to production'],
    ['npx wrangler deploy', 'change or remove a production Worker deployment'],
    [
      'npx.cmd wrangler deploy',
      'change or remove a production Worker deployment',
    ],
    [
      '.\\node_modules\\.bin\\wrangler.cmd deploy',
      'change or remove a production Worker deployment',
    ],
    ['npm run db:migrate:remote', 'apply migrations to production D1'],
    ['npm run secrets:put -- KEY', 'replace a production Worker secret'],
    [
      'npm run corpus:import -- --commit',
      'write or clean-replace production document data',
    ],
    [
      'npm run roster:backfill -- --remote --write --operator=operator-id',
      'write production roster or access-audit data',
    ],
    [
      'npm install-scripts approve esbuild',
      'let dependency install scripts run while production credentials are available',
    ],
    // PowerShell runs subexpressions, groups and script blocks, even inside double quotes.
    ['Write-Output $(npm run deploy)', 'deploy the application to production'],
    [
      'Write-Output "$(npm run deploy)"',
      'deploy the application to production',
    ],
    ['Write-Output @(npm run deploy)', 'deploy the application to production'],
    ['(npm run deploy)', 'deploy the application to production'],
    ['& { npm run deploy }', 'deploy the application to production'],
    [
      'Invoke-Command -ScriptBlock { npm run check; npm run deploy }',
      'deploy the application to production',
    ],
    [
      'Write-Output "${env:USERNAME} $(npm run deploy)"',
      'deploy the application to production',
    ],
    [
      'Set-Content f.md @"\nBuilt $(npm run deploy)\n"@',
      'deploy the application to production',
    ],
    [
      "Write-Output 'npm run check' # done\nnpm run deploy",
      'deploy the application to production',
    ],
    // A wrapper runs the string it is given.
    [
      "Invoke-Expression 'npm run deploy'",
      'deploy the application to production',
    ],
    ['iex "npm run deploy"', 'deploy the application to production'],
    [
      "Invoke-Expression -Command 'npm run deploy'",
      'deploy the application to production',
    ],
    ['cmd /c "npm run deploy"', 'deploy the application to production'],
    ['cmd.exe /C npm run deploy', 'deploy the application to production'],
    ['cmd /k "npm run de^ploy"', 'deploy the application to production'],
    ['pwsh -Command "npm run deploy"', 'deploy the application to production'],
    [
      "powershell.exe -NoProfile -c 'npm run deploy'",
      'deploy the application to production',
    ],
    ['bash -c "npm run deploy"', 'deploy the application to production'],
    [
      "& 'C:\\Program Files\\Git\\bin\\bash.exe' -lc 'npm run deploy'",
      'deploy the application to production',
    ],
    [
      "Start-Process npm -ArgumentList 'run','deploy'",
      'deploy the application to production',
    ],
    [
      "Start-Process npm -ArgumentList 'run deploy'",
      'deploy the application to production',
    ],
    [
      "Start-Process -FilePath npm.cmd -ArgumentList 'run deploy' -Wait",
      'deploy the application to production',
    ],
    ["saps npm 'run','deploy'", 'deploy the application to production'],
    // The cf CLI, in the forms PowerShell finds it (#870).
    ['cf deploy', WORKER_DEPLOYMENT],
    ['cf.cmd deploy', WORKER_DEPLOYMENT],
    ['CF deploy', WORKER_DEPLOYMENT],
    ['cloudflare.ps1 deploy', WORKER_DEPLOYMENT],
    ['.\\node_modules\\.bin\\cf.cmd deploy', WORKER_DEPLOYMENT],
    ['npx cf deploy', WORKER_DEPLOYMENT],
    ['npx.cmd cf deploy', WORKER_DEPLOYMENT],
    ['npx cf@latest deploy', WORKER_DEPLOYMENT],
    ['npm exec cf -- deploy', WORKER_DEPLOYMENT],
    ['npm run check; cf workers versions create --prebuilt', WORKER_VERSION],
    ['cf workers secrets update API_KEY', WORKER_SECRETS],
    ['cf d1 raw example-database-id --sql "DELETE FROM lots"', PRODUCTION_D1],
    [
      'cf d1 raw example-database-id --sql "SELECT 1" --local --remote',
      PRODUCTION_D1,
    ],
    ['cf future-product mutate production', UNCLASSIFIED],
    ['& (gcm cf) deploy', WORKER_DEPLOYMENT],
    ["Start-Process cf -ArgumentList 'deploy'", WORKER_DEPLOYMENT],
    ["iex 'cf deploy'", WORKER_DEPLOYMENT],
    [
      "start wrangler.cmd 'deploy'",
      'change or remove a production Worker deployment',
    ],
    // Install-script switches set as PowerShell environment variables.
    [
      "$env:npm_config_dangerously_allow_all_scripts = 'true'; npm ci",
      'let dependency install scripts run while production credentials are available',
    ],
    [
      "$env:NPM_CONFIG_ALLOW_SCRIPTS='canvas'",
      'let dependency install scripts run while production credentials are available',
    ],
    [
      "[Environment]::SetEnvironmentVariable('npm_config_allow_scripts', 'canvas', 'User')",
      'let dependency install scripts run while production credentials are available',
    ],
    [
      "Set-Item env:npm_config_dangerously_allow_all_scripts 'true'",
      'let dependency install scripts run while production credentials are available',
    ],
    // An encoded command cannot be read, so it always prompts.
    [
      'pwsh -EncodedCommand bgBwAG0AIAB0AGUAcwB0AA==',
      'run an encoded PowerShell command the hook cannot read',
    ],
    [
      'powershell -enc bgBwAG0AIAB0AGUAcwB0AA==',
      'run an encoded PowerShell command the hook cannot read',
    ],
    [
      'pwsh -NoProfile -e bgBwAG0AIAB0AGUAcwB0AA==',
      'run an encoded PowerShell command the hook cannot read',
    ],
    [
      'powershell.exe /ec bgBwAG0AIAB0AGUAcwB0AA==',
      'run an encoded PowerShell command the hook cannot read',
    ],
    // Found in review: forms PowerShell runs that the first reading missed.
    ["$null = iex 'npm run deploy'", 'deploy the application to production'],
    ['$o = cmd /c "npm run deploy"', 'deploy the application to production'],
    [
      "$p = Start-Process npm -ArgumentList 'run','deploy' -PassThru",
      'deploy the application to production',
    ],
    [". iex 'npm run deploy'", 'deploy the application to production'],
    [". cmd /c 'npm run deploy'", 'deploy the application to production'],
    ["wsl bash -c 'npm run deploy'", 'deploy the application to production'],
    ["'npm run deploy' | iex", 'deploy the application to production'],
    ["iex -Command:'npm run deploy'", 'deploy the application to production'],
    [
      "Start-Process npm -ArgumentList @('run','deploy')",
      'deploy the application to production',
    ],
    [
      "Start-Process npm -ArgumentList ('run','deploy')",
      'deploy the application to production',
    ],
    [
      "Start-Process npm -ArgumentList:'run deploy'",
      'deploy the application to production',
    ],
    [
      'pwsh --EncodedCommand bgBwAG0AIAB0AGUAcwB0AA==',
      'run an encoded PowerShell command the hook cannot read',
    ],
    [
      'pwsh –EncodedCommand bgBwAG0AIAB0AGUAcwB0AA==',
      'run an encoded PowerShell command the hook cannot read',
    ],
    [
      "Start-Process pwsh -ArgumentList '-enc','bgBwAG0AIAB0AGUAcwB0AA=='",
      'run an encoded PowerShell command the hook cannot read',
    ],
    [
      'cmd /c powershell -enc bgBwAG0AIAB0AGUAcwB0AA==',
      'run an encoded PowerShell command the hook cannot read',
    ],
    [
      'cmd /c "npm run check & npm run deploy"',
      'deploy the application to production',
    ],
    ['cmd /cnpm run deploy', 'deploy the application to production'],
    ['cmd /c"npm run deploy"', 'deploy the application to production'],
    [
      'iex "npm run check`nnpm run deploy"',
      'deploy the application to production',
    ],
    [
      'pwsh -c "npm run check`nnpm run deploy"',
      'deploy the application to production',
    ],
    ['npm 2>&1 run deploy', 'deploy the application to production'],
    ['npm *>&1 run deploy', 'deploy the application to production'],
    ['npm run deploy', 'deploy the application to production'],
    ['npm\frun\fdeploy', 'deploy the application to production'],
    ['& (gcm npm) run deploy', 'deploy the application to production'],
    // A value the hook cannot read is asked about rather than assumed safe.
    ["$c = 'npm run deploy'; iex $c", 'deploy the application to production'],
    [
      "[scriptblock]::Create('npm run deploy').Invoke()",
      'deploy the application to production',
    ],
    [
      "$ExecutionContext.InvokeCommand.InvokeScript('npm run deploy')",
      'deploy the application to production',
    ],
    [
      "npm run $('deploy')",
      'run an npm script whose name the hook cannot read',
    ],
    ['npm run $script', 'run an npm script whose name the hook cannot read'],
  ])('requires confirmation through PowerShell for %s', (command, reason) => {
    expect(throughTool('PowerShell', command)).toBe(reason);
  });

  it.each([
    'npm run deploy:check',
    'npm test',
    'npm ci',
    'npm install example-package',
    'npx wrangler d1 list',
    'npx wrangler deploy --dry-run',
    'cf d1 list',
    'cf.cmd whoami',
    'npx cf deploy --dry-run',
    'cf d1 raw example-database-id --sql "SELECT 1" --local',
    'cf r2 objects put docs/report.pdf --file report.pdf --local',
  ])(
    'does not prompt through PowerShell for read-only, local, or verification work: %s',
    (command) => {
      expect(throughTool('PowerShell', command)).toBeNull();
    },
  );

  // PowerShell follows the same rule: what a command runs, not what it mentions (#910).
  it.each([
    [
      'Get-ChildItem node_modules/wrangler',
      'npx wrangler future-resource mutate production',
      UNCLASSIFIED,
    ],
    [
      'gci node_modules\\cf node_modules\\cf\\dist | Select-Object -First 40',
      'cf future-product mutate production',
      UNCLASSIFIED,
    ],
    [
      'Get-Content scripts\\put-secret.ts -TotalCount 40',
      'node scripts\\put-secret.ts KEY',
      OPERATOR_SCRIPT,
    ],
    [
      'cat scripts/put-secret.ts',
      'tsx scripts/put-secret.ts KEY',
      OPERATOR_SCRIPT,
    ],
    [
      'type scripts\\put-secret.ts',
      'node scripts\\put-secret.ts',
      OPERATOR_SCRIPT,
    ],
    [
      'Select-String -Path wrangler.toml -Pattern wrangler',
      'wrangler deploy',
      WORKER_DEPLOYMENT,
    ],
    [
      '$lines = sls wrangler package.json',
      '$out = npx wrangler deploy',
      WORKER_DEPLOYMENT,
    ],
    [
      "if (Test-Path node_modules/cf) { Write-Output 'yes' }",
      'if (Test-Path x) { cf deploy }',
      WORKER_DEPLOYMENT,
    ],
    [
      '$n += 1; gci node_modules/wrangler',
      '$n += 1; npx wrangler deploy',
      WORKER_DEPLOYMENT,
    ],
    [
      '(gci node_modules/wrangler).Count',
      '& (gcm wrangler) deploy',
      WORKER_DEPLOYMENT,
    ],
    [
      '$n = (gci node_modules/wrangler).Count',
      '$n = (npx wrangler deploy)',
      WORKER_DEPLOYMENT,
    ],
    [
      "gh issue list --search 'wrangler'",
      'gh issue list --search (npx wrangler deploy)',
      WORKER_DEPLOYMENT,
    ],
    [
      'npm view wrangler version',
      'npm exec wrangler deploy',
      WORKER_DEPLOYMENT,
    ],
    [
      'npm.cmd install -D cf wrangler',
      'npm.cmd install -D cf@^1.3.0 --allow-scripts=cf',
      'let dependency install scripts run while production credentials are available',
    ],
    [
      "foreach ($s in 'lint','check') { npm run $s }",
      "foreach ($s in 'lint','deploy') { npm run $s }",
      DEPLOY,
    ],
    [
      'foreach($s in @("lint", "check")){ npm run "$s" | Select-Object -Last 3 }',
      'foreach($s in @("lint", "deploy")){ npm run "$s" }',
      DEPLOY,
    ],
    [
      "foreach ($w in 'a','b') { foreach ($S in 'lint') { npm run -s ${s} -w $w } }",
      "foreach ($w in 'a','b') { foreach ($S in 'deploy') { npm run -s ${s} -w $w } }",
      DEPLOY,
    ],
    [
      'foreach ($s in \'check\') { npm run "format:$s" }',
      'foreach ($s in \'remote\') { npm run "db:migrate:$s" }',
      'apply migrations to production D1',
    ],
  ])('passes %j through PowerShell, but asks for %j', (reads, runs, reason) => {
    expect(throughTool('PowerShell', reads)).toBeNull();
    expect(throughTool('PowerShell', runs)).toBe(reason);
  });

  it.each([
    ['Get-Content scripts/put-secret.ts | node -', OPERATOR_SCRIPT],
    ['gci node_modules/.bin/wrangler.cmd | % { & $_ deploy }', UNCLASSIFIED],
    ['& (gci node_modules/.bin/wrangler.cmd) deploy', WORKER_DEPLOYMENT],
    ["if ($x) { 'a' } wrangler deploy", WORKER_DEPLOYMENT],
    ['Copy-Item scripts/put-secret.ts x.ts', OPERATOR_SCRIPT],
    // A list that is computed, or a variable changed inside the loop or used outside it.
    ['foreach ($s in $list) { npm run $s }', DYNAMIC_SCRIPT],
    ["foreach ($s in 'lint',$x) { npm run $s }", DYNAMIC_SCRIPT],
    ["foreach ($s in 'lint') { $s = 'deploy'; npm run $s }", DYNAMIC_SCRIPT],
    ["foreach ($s in 'lint') { $script:S += 'x'; npm run $s }", DYNAMIC_SCRIPT],
    [
      "foreach ($s in 'lint') { Set-Variable s deploy; npm run $s }",
      DYNAMIC_SCRIPT,
    ],
    [
      "foreach ($s in 'lint') { foreach ($s in $x) { }; npm run $s }",
      DYNAMIC_SCRIPT,
    ],
    ["foreach ($s in 'lint') { . ./vars.ps1; npm run $s }", DYNAMIC_SCRIPT],
    ["foreach ($s in 'lint') { iex $code; npm run $s }", DYNAMIC_SCRIPT],
    [
      "foreach ($s in 'db:migrate') { $s += ':remote'; npm run $s }",
      DYNAMIC_SCRIPT,
    ],
    ["foreach ($s in 'lint') { $s ??= 'deploy'; npm run $s }", DYNAMIC_SCRIPT],
    ["foreach ($s in 'lint') { ++$s; npm run $s }", DYNAMIC_SCRIPT],
    ["foreach ($s in 'lint') { npm run $s:deploy }", DYNAMIC_SCRIPT],
    [
      "foreach ($s in 'lint') { npm run ${s}.Replace('lint','deploy') }",
      DYNAMIC_SCRIPT,
    ],
    ['foreach ($s in names) { npm run $s }', DYNAMIC_SCRIPT],
    ['npm run (gc name.txt)', DYNAMIC_SCRIPT],
    ['npm run @a', DYNAMIC_SCRIPT],
    [
      "foreach ($s in 'lint') { Set-Variable -Name:s deploy; npm run $s }",
      DYNAMIC_SCRIPT,
    ],
    [
      "foreach ($s in 'lint') { Set-Item variable:s deploy; npm run $s }",
      DYNAMIC_SCRIPT,
    ],
    ["foreach ($s in 'lint') { $s++; npm run $s }", DYNAMIC_SCRIPT],
    ["foreach ($s in 'lint') { --$s; npm run $s }", DYNAMIC_SCRIPT],
    [
      "foreach ($s in 'lint') { Edit-Name ([ref]$s); npm run $s }",
      DYNAMIC_SCRIPT,
    ],
    [
      "foreach ($s in 'lint') { $s, $x = 'deploy', 1; npm run $s }",
      DYNAMIC_SCRIPT,
    ],
    ["foreach ($s in 'lint') { npm run $s[0] }", DYNAMIC_SCRIPT],
    ["foreach ($s in 'lint') { npm run $scope }", DYNAMIC_SCRIPT],
    [
      "foreach ($s in 'check') { npm run $s.Replace('check','deploy') }",
      DYNAMIC_SCRIPT,
    ],
    ["foreach ($s in 'lint') { }; npm run $s", DYNAMIC_SCRIPT],
    ['npm run "db:migrate:$where"', DYNAMIC_SCRIPT],
  ])('still asks through PowerShell for %j', (command, reason) => {
    expect(throughTool('PowerShell', command)).toBe(reason);
  });

  // Workers Builds' two triggers run these scripts after `npm run build` (#872).
  it.each([
    ['workers-builds:deploy', 'deploy the application to production'],
    ['workers-builds:upload', 'upload a new version of the production Worker'],
  ])('requires confirmation before npm run %s', (script, reason) => {
    expect(productionConfirmationReason(`npm run ${script}`)).toBe(reason);
    expect(productionConfirmationReason(`npm --prefix . run ${script}`)).toBe(
      reason,
    );
    expect(
      productionConfirmationReason(`npm run check && npm run ${script}`),
    ).toBe(reason);
    expect(throughTool('PowerShell', `npm run ${script}`)).toBe(reason);
  });

  it('requires confirmation before every package script that deploys or uploads the Worker', () => {
    const { scripts } = JSON.parse(
      readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'),
    ) as { scripts: Record<string, string> };
    // Both CLIs: `cf` deploys the site (#873), and Wrangler still can.
    const deploys =
      /\b(?:wrangler\s+(?:deploy|versions\s+(?:upload|deploy))|cf\s+(?:deploy|previews\s+deploy|workers\s+(?:versions\s+create|deployments\s+create|triggers\s+deploy)))\b/;
    const deployingScripts = Object.entries(scripts)
      .filter(([, body]) => deploys.test(body) && !/--dry-run\b/.test(body))
      .map(([name]) => name);

    expect(deployingScripts).toEqual(
      expect.arrayContaining([
        'deploy',
        'workers-builds:deploy',
        'workers-builds:upload',
      ]),
    );
    const ungated = deployingScripts.filter(
      (name) => productionConfirmationReason(`npm run ${name}`) === null,
    );
    expect(ungated).toEqual([]);
  });

  // Text PowerShell only passes along is data, not a command it runs (#591's rule, #592).
  it.each([
    "git commit -m 'npm run deploy now prompts'",
    'git commit -m "npm run deploy now prompts"',
    "Write-Output 'npm run deploy'",
    "Set-Content f.md @'\nnpm run deploy\n'@",
    'Set-Content f.md @"\nnpm run deploy\n"@',
    "Set-Content f.md @'\nnpm run deploy\n'@; Write-Output 'done'",
    "iex 'npm run deploy:check'",
    'cmd /c "npm test"',
    "Start-Process npm -ArgumentList 'test'",
    'pwsh -File build.ps1',
    'pwsh -ExecutionPolicy Bypass -File build.ps1',
    '# npm run deploy',
    'npm test # then npm run deploy',
    '<# npm run deploy #> npm test',
    'Write-Output "costs $5 (npm run deploy)"',
  ])(
    'does not prompt through PowerShell for text passed as data: %s',
    (command) => {
      expect(throughTool('PowerShell', command)).toBeNull();
    },
  );

  it('passes a tool call that carries no command', () => {
    expect(
      hookConfirmationReason({
        tool_name: 'Read',
        tool_input: { file_path: 'npm run deploy' },
      }),
    ).toBeNull();
    expect(
      hookConfirmationReason({
        tool_name: 'Monitor',
        tool_input: { ws: { url: 'wss://example.com/npm-run-deploy' } },
      }),
    ).toBeNull();
    expect(hookConfirmationReason({ tool_name: 'Agent' })).toBeNull();
  });

  it('still fails on a Bash call whose command is not a string', () => {
    expect(() =>
      hookConfirmationReason({ tool_name: 'Bash', tool_input: {} }),
    ).toThrow();
  });
});
