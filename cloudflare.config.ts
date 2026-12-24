// What the site's Worker is built and deployed from (#873, ADR 0032). The Astro
// adapter reads this file at build time and writes `.cloudflare/output/v1/`,
// which `cf` deploys. The `Env` types are generated from it too (#874), so a
// binding or var added here is typed with no other step.
//
// `wrangler.toml` stays beside it for the operator commands that still run
// through Wrangler (D1 migrations, secrets, the corpus and maintenance scripts).
// It carries only what they read: the Worker's name, the database, the KV
// namespaces and the bucket. Wrangler never reads this file, and `cf` never reads
// that one, so a change to one of those is made in both: `npm run
// check:worker-config` fails the build when they disagree, or when the built
// Worker differs from production's.
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { bindings, defineConfig, triggers } from 'cf/config';

/**
 * `npm run dev` only: every name in the gitignored `.dev.vars`, as a secret whose
 * value the dev server reads from that file. Without this the dev server drops a
 * `.dev.vars` value this file does not name, and a plain var here wins over one it
 * does, so sign-in on localhost would run with no secret and the production
 * `BETTER_AUTH_URL`. A build never declares them: the deployed Worker keeps the
 * secrets it already holds.
 */
function localSecrets() {
  if (!existsSync('.dev.vars')) return {};
  const names = Object.keys(parseEnv(readFileSync('.dev.vars', 'utf8')));
  return Object.fromEntries(names.map((name) => [name, bindings.secret()]));
}

export default defineConfig(({ mode }) => ({
  worker: {
    name: 'valleys-at-ashebrook-hoa',
    // Astro's handler plus the `scheduled` handler the crons below invoke.
    entrypoint: 'src/worker.ts',
    compatibilityDate: '2026-06-01',
    compatibilityFlags: ['nodejs_compat'],

    // The site is served from exactly one origin. Both *.workers.dev routes are
    // disabled in the dashboard; these pin that off in the repo so a deploy cannot
    // quietly restore them. `workersDev` is the production route; `previewUrls` is
    // the wildcard that would otherwise serve every uploaded version against the
    // production D1, R2, and secrets.
    workersDev: false,
    previewUrls: false,

    // Workers Logs — makes production observable (invocation logs, console output,
    // errors) from the Cloudflare dashboard. Sampling defaults to 100%.
    observability: { enabled: true },

    // The daily jobs, and the Association Calendar refresh every 15 minutes (#736).
    // `runScheduledJobs` dispatches on the expression, so the two stay apart.
    triggers: [
      triggers.scheduled({ schedule: '0 7 * * *' }),
      triggers.scheduled({ schedule: '*/15 * * * *' }),
    ],

    env: {
      // Non-secret runtime vars. Kept here (not as dashboard-only values) so the
      // repo is the source of truth and Git auto-deploys stay in sync. Secrets stay
      // out of this file: `npm run secrets:put` sets them on the Worker, and
      // src/ambient.d.ts types them.
      BETTER_AUTH_URL: bindings.text('https://ashebrookresidents.com'),
      TURNSTILE_SITE_KEY: bindings.text('0x4AAAAAADt_bUgYAEN03njN'),
      WEB3FORMS_KEY: bindings.text('ad82b2e5-ff8c-49dd-82fb-50bf90272b55'),
      AI_SEARCH_INSTANCE: bindings.text('ashebrook-ai-docs-search'),
      // Lets the daily R2 orphan sweep delete (#442). Only the literal "true" does;
      // any other value reports and deletes nothing. Deleted objects can't be
      // restored.
      R2_SWEEP_DELETE: bindings.text('true'),

      // Its migrations directory is a Wrangler setting (`migrations_dir`), because
      // Wrangler applies the migrations.
      DATABASE: bindings.d1({
        name: 'ashebrook-hoa',
        id: '8abbb40e-5436-4884-b3af-583d92368fe0',
      }),

      KV: bindings.kv({ id: 'f778a5efde9f42e491ea3f35fe2a007e' }),
      // Astro Sessions store. Required by @astrojs/cloudflare, which enables Astro
      // sessions against a KV binding named SESSION by default and adds the binding
      // itself, with no id, when it is missing here. App auth uses Better Auth's D1
      // sessions, not Astro.session, which is why no src/ code references SESSION.
      SESSION: bindings.kv({ id: '1974eb0f5ccd4c4e9c12bdde96308e72' }),

      DOCS: bindings.r2({ name: 'ashebrook-hoa-docs' }),

      // Workers AI binding — used for the admin document assistant's retrieval via
      // Cloudflare AI Search (env.AI.autorag(...)). The AI Search instance is
      // created once in the dashboard against the ashebrook-hoa-docs R2 bucket (see
      // SETUP.md).
      AI: bindings.ai({}),

      // Images binding: converts the home hero photo at upload (#742) to resized
      // AVIF and WebP copies, stored in DOCS under site/hero/. The Astro adapter
      // would add this binding itself; declaring it here makes the dependency
      // explicit.
      IMAGES: bindings.images({}),

      // Site Search's rate limit (#734): about 60 searches a minute per client IP,
      // for `/search` and `GET /api/content/search`. The namespace is an integer
      // unique in the Cloudflare account; a binding sharing it would share counters.
      SEARCH_RATE_LIMITER: bindings.rateLimit({
        namespace: '7340',
        simple: { limit: 60, period: 60 },
      }),

      ...(mode === 'development' ? localSecrets() : {}),
    },
  },
}));
