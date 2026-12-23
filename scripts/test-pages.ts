// `npm run test:pages`: the `pages` check (#716), the same command locally
// and in CI.
//
//   1. Build the Worker, with the build-time PUBLIC_* values blanked so a
//      local `.env` cannot make the pages differ from CI's.
//   2. For each settings pass, migrate a fresh local D1 under
//      .wrangler/pages/<pass> and write the harness seed into it, through
//      Wrangler and the root wrangler.toml, as `npm run db:migrate:local` does.
//      No remote binding is touched: every Wrangler call here is `--local`.
//   3. Pick the routes to screenshot from the files the change touches.
//   4. Run Playwright, which starts one scripts/serve-build.ts per pass.
//   5. On a full run, fail when a known violation no longer occurs, or when
//      the list gained an entry over the base: the list may only shrink.
//
// Options: `--no-build` reuses .cloudflare/output/. Anything else goes to Playwright, and a
// filtered run (any extra argument) skips the stale-entry check in step 5.
// PAGES_BASE names the commit to compare against (CI passes the PR's base);
// without it, the merge base with origin/main. PAGES_SCREENSHOTS=all
// screenshots every route.
import { spawnSync } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { hashPassword } from 'better-auth/crypto';
import {
  addedFindings,
  dedupe,
  findingKey,
  parseKnownList,
  screenshotRoutes,
  staleFindings,
  type Finding,
} from '../test/pages/findings.ts';
import {
  BUILD_OUTPUT_CONFIG,
  HARNESS_DIR,
  KNOWN_LIST,
  OBSERVED_DIR,
  PASSES,
  SCREENSHOT_LIST,
  baseUrl,
  devVarsFile,
  persistDir,
} from '../test/pages/harness.ts';
import { ROUTES } from '../test/pages/routes.ts';
import { runPlaywright } from '../test/pages/run-playwright.ts';
import { seedSql } from '../test/pages/seed.ts';
import { SEED } from '../test/pages/seed-ids.ts';

const started = Date.now();
const args = process.argv.slice(2);
const build = !args.includes('--no-build');
const playwrightArgs = args.filter((a) => a !== '--no-build');

function run(command: string, extraEnv: Record<string, string> = {}): void {
  console.log(`\n> ${command}`);
  const result = spawnSync(command, {
    shell: true,
    stdio: 'inherit',
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', ...extraEnv },
  });
  if (result.status !== 0) {
    throw new Error(`failed (${result.status ?? result.signal}): ${command}`);
  }
}

function git(gitArgs: string): string | null {
  const result = spawnSync(`git ${gitArgs}`, {
    shell: true,
    encoding: 'utf8',
  });
  return result.status === 0 ? result.stdout.trim() : null;
}

/**
 * The commit this change is compared against. A named PAGES_BASE that git
 * cannot resolve (a typo, or a shallow clone) stops the run here rather than
 * quietly skipping the shrink check. Without one, the merge base with
 * origin/main, or nothing (no comparison) when that is unknown too.
 */
function baseCommit(): string | null {
  const named = process.env.PAGES_BASE?.trim();
  if (named && !/^0+$/.test(named)) {
    // Quoted: cmd.exe, the shell on Windows, eats a bare `^`.
    if (git(`cat-file -e "${named}^{commit}"`) === null) {
      throw new Error(
        `PAGES_BASE ${named} is not a commit in this clone; fetch it (CI checks out with fetch-depth: 0)`,
      );
    }
    return named;
  }
  return git('merge-base HEAD origin/main');
}

const base = baseCommit();
if (base === null) {
  console.log(
    'No base commit: screenshotting every route and skipping the shrink check.',
  );
}

if (build) {
  run('npm run build', {
    PUBLIC_GOOGLE_CALENDAR_ID: '',
  });
}
if (!existsSync(BUILD_OUTPUT_CONFIG)) {
  throw new Error(`${BUILD_OUTPUT_CONFIG} is missing; run without --no-build`);
}

rmSync(HARNESS_DIR, { recursive: true, force: true });
mkdirSync(join(HARNESS_DIR, 'auth'), { recursive: true });

const passwordHash = await hashPassword(SEED.password);
for (const pass of PASSES) {
  // A fresh secret per run; the values below exist only for this run.
  const secret = randomBytes(32).toString('base64url');
  // The seeded invitation's token, stored as the app stores one: HMAC-SHA256
  // under the secret, in hex (`hashInvitationToken`). Should the two drift,
  // `/tenant-invite` renders its broken-link notice and its route's
  // main-content check fails.
  const invitationTokenHash = createHmac('sha256', secret)
    .update(SEED.invitationToken)
    .digest('hex');
  const vars = [
    `BETTER_AUTH_SECRET=${secret}`,
    `BETTER_AUTH_URL=${baseUrl(pass)}`,
  ];
  if (pass === 'flags') {
    // A payment can be read only with a provider configured. These name the
    // adapter but are not credentials; the seeded payment is settled, so the
    // page never asks the provider anything.
    vars.push(
      'PAYMENTS_PROVIDER=stripe',
      'PAYMENTS_API_KEY=pages-harness-placeholder',
      'PAYMENTS_WEBHOOK_SECRET=pages-harness-placeholder',
    );
  }
  mkdirSync(persistDir(pass), { recursive: true });
  writeFileSync(devVarsFile(pass), vars.join('\n') + '\n');

  // The same state scripts/serve-build.ts serves from.
  const wrangler = `npx wrangler d1 %s ashebrook-hoa --local --persist-to "${resolve(persistDir(pass))}"`;
  // CI=true: apply without the interactive confirmation.
  run(wrangler.replace('%s', 'migrations apply'), { CI: 'true' });
  const seedFile = join(HARNESS_DIR, `${pass}-seed.sql`);
  writeFileSync(seedFile, seedSql(pass, passwordHash, invitationTokenHash));
  run(`${wrangler.replace('%s', 'execute')} --file "${seedFile}"`);

  if (pass === 'flags') {
    // The seeded hero photo's six copies (#742), as an upload writes them
    // (`HERO_PHOTO_WIDTHS` and `HERO_PHOTO_FORMATS` in src/lib/hero-photo.ts).
    // Every width is the same synthetic fixture; the page only needs each
    // name to answer with an image of its type.
    for (const width of [400, 800, 1200]) {
      for (const extension of ['avif', 'webp']) {
        const key = `ashebrook-hoa-docs/site/hero/${SEED.heroPhoto.id}/${width}.${extension}`;
        const fixture = resolve(`test/pages/fixtures/hero-photo.${extension}`);
        run(
          `npx wrangler r2 object put "${key}" --file "${fixture}" --content-type image/${extension} --local --persist-to "${resolve(persistDir(pass))}"`,
        );
      }
    }
  }
}

let shots: string[];
if (process.env.PAGES_SCREENSHOTS === 'all' || base === null) {
  shots = ROUTES.map((r) => r.file);
} else {
  const changed = git(`diff --name-only ${base}`);
  if (changed === null) {
    throw new Error(`git diff against ${base} failed`);
  } else {
    shots = screenshotRoutes(changed.split('\n').filter(Boolean), ROUTES).map(
      (r) => r.file,
    );
  }
}
writeFileSync(SCREENSHOT_LIST, JSON.stringify(shots));
console.log(`\nScreenshotting ${shots.length} of ${ROUTES.length} routes.`);

const playwright = runPlaywright(playwrightArgs);
let failed = playwright.status !== 0;

const known = parseKnownList(readFileSync(KNOWN_LIST, 'utf8'));
const show = (findings: Finding[]) =>
  findings.map((f) => `  - ${findingKey(f)}`).join('\n');

if (playwrightArgs.length === 0 && !failed) {
  const observed = dedupe(
    readdirSync(OBSERVED_DIR).flatMap(
      (file) =>
        JSON.parse(readFileSync(join(OBSERVED_DIR, file), 'utf8')) as Finding[],
    ),
  );
  const stale = staleFindings(known, observed);
  if (stale.length > 0) {
    failed = true;
    console.error(
      `\nThese known violations no longer occur. Remove them from ${KNOWN_LIST}:\n${show(stale)}`,
    );
  }
} else if (playwrightArgs.length > 0) {
  console.log('\nFiltered run: the stale known-violations check was skipped.');
}

// The base is a known commit by now, so a missing list there means the base
// predates the job (the PR that adds it), not that git failed.
const baseHasList =
  base !== null && git(`cat-file -e ${base}:${KNOWN_LIST}`) !== null;
const baseList = baseHasList ? git(`show ${base}:${KNOWN_LIST}`) : null;
if (baseHasList && baseList === null) {
  throw new Error(`could not read ${KNOWN_LIST} at ${base}`);
}
const added = addedFindings(
  known,
  baseList === null ? null : parseKnownList(baseList),
);
if (added.length > 0) {
  failed = true;
  console.error(
    `\n${KNOWN_LIST} may only shrink, but it gained over ${base}:\n${show(added)}`,
  );
}

const seconds = Math.round((Date.now() - started) / 1000);
console.log(`\ntest:pages took ${Math.floor(seconds / 60)}m ${seconds % 60}s.`);
process.exit(failed ? 1 : 0);
