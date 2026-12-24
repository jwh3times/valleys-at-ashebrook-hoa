/**
 * The Worker config contract (#871): fail when the built Worker's deployed
 * configuration differs from today's production Worker.
 *
 * `npm run build` emits what `cf` deploys, the Build Output in
 * `.cloudflare/output/v1/` (#873). This reads its Worker configuration, puts it
 * in `wrangler.toml`'s terms (`builtWorker`) and compares it, field by field,
 * with one fixed expectation, `EXPECTED_WORKER` below, which equals the
 * production Worker. A wrong database id, a lost cron or a `workers.dev` route
 * turned back on then fails the `build` job before Workers Builds can deploy it.
 * A deliberate binding change edits the expectation in the same PR.
 *
 * The entrypoint is read from `cloudflare.config.ts` itself: a build without it
 * bundles the adapter's own entry, which has no `scheduled` handler for the crons
 * to call, under the same file name.
 *
 * It then compares the same configuration with `wrangler.toml`
 * (`configFileDifferences`). The build comes from `cloudflare.config.ts`, while D1
 * migrations and the operator commands read `wrangler.toml`; were the two to name
 * different resources, a migration would reach one database and the site another.
 * Only the fields those commands need are in both (`SHARED_FIELDS`, #874), and
 * `wrangler.toml` may hold no others: nothing would read them
 * (`strayWranglerFields`).
 *
 * Everything the build emits is compared, so a binding the adapter adds on its own
 * (it adds SESSION, IMAGES and ASSETS when `cloudflare.config.ts` lacks them,
 * SESSION without an id, which would auto-provision a new namespace) is reported
 * like any other drift. An empty value (`[]`, `{}`, or an object holding only
 * empty values) counts as absent, since it configures nothing. Binding lists are
 * compared by binding name, not position, and lists of plain strings (crons,
 * compatibility flags) as sets.
 *
 * The migrations directory is only in `wrangler.toml`, because Wrangler applies
 * the migrations and `cloudflare.config.ts` has no field for it, so the contract
 * reads it from there.
 *
 * Usage, offline and without credentials, after `npm run build`:
 *
 *   npm run check:worker-config
 *   node --experimental-strip-types scripts/check-worker-config.ts [output] [wrangler.toml] [cloudflare.config.ts]
 *
 * Exits 1 naming each field that differs, with both values.
 */

import { existsSync, globSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse } from 'smol-toml';

const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);

/** The Build Output `npm run build` emits, relative to the repository. */
const BUILD_OUTPUT = '.cloudflare/output/v1';

/** In that output, the Worker that is deployed. */
const DEPLOYED_WORKER = 'default';
/** And the one the adapter only prerenders with, which never is. */
const PRERENDER_WORKER = 'prerender';

/**
 * Today's production Worker. Vars only, as `cloudflare.config.ts` publishes them:
 * secrets are set with `npm run secrets:put` and never appear in a build.
 * Binding lists are keyed by binding name.
 */
export const EXPECTED_WORKER = {
  name: 'valleys-at-ashebrook-hoa',
  // The source `cloudflare.config.ts` names, and the adapter's bundle of it,
  // relative to the emitted file.
  entrypoint: 'src/worker.ts',
  main: 'entry.mjs',
  compatibility_date: '2026-06-01',
  compatibility_flags: ['nodejs_compat'],
  triggers: { crons: ['*/15 * * * *', '0 7 * * *'] },
  workers_dev: false,
  preview_urls: false,
  observability: { enabled: true },
  vars: {
    AI_SEARCH_INSTANCE: 'ashebrook-ai-docs-search',
    BETTER_AUTH_URL: 'https://ashebrookresidents.com',
    R2_SWEEP_DELETE: 'true',
    TURNSTILE_SITE_KEY: '0x4AAAAAADt_bUgYAEN03njN',
    WEB3FORMS_KEY: 'ad82b2e5-ff8c-49dd-82fb-50bf90272b55',
  },
  d1_databases: {
    DATABASE: {
      database_name: 'ashebrook-hoa',
      database_id: '8abbb40e-5436-4884-b3af-583d92368fe0',
      migrations_dir: 'src/server/db/migrations',
    },
  },
  kv_namespaces: {
    KV: { id: 'f778a5efde9f42e491ea3f35fe2a007e' },
    SESSION: { id: '1974eb0f5ccd4c4e9c12bdde96308e72' },
  },
  r2_buckets: { DOCS: { bucket_name: 'ashebrook-hoa-docs' } },
  ai: { binding: 'AI' },
  images: { binding: 'IMAGES' },
  ratelimits: {
    SEARCH_RATE_LIMITER: {
      namespace_id: '7340',
      simple: { limit: 60, period: 60 },
    },
  },
  // The adapter's static-assets binding.
  assets: { binding: 'ASSETS' },
  // Source maps are uploaded with the Worker, so Workers Logs shows source stack
  // traces. `cf` uploads every map in the Build Output, so this says it has one.
  upload_source_maps: true,
};

export interface Difference {
  field: string;
  expected: unknown;
  built: unknown;
}

/** What the check reads of a Build Output (`readBuildOutput`). */
export interface BuildOutput {
  /** `config.json`: how the output was built, and any setting on all of it. */
  root: {
    producer?: unknown;
    buildContext?: { isPreview?: boolean; mode?: string };
    [setting: string]: unknown;
  };
  /** The deployed Worker's `worker.config.json`. */
  worker: Record<string, unknown>;
  hasSourceMaps: boolean;
  /** Workers in the output besides the deployed and the prerender one. */
  otherWorkers: string[];
  containers: string[];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isEmpty(value: unknown): boolean {
  if (Array.isArray(value)) return value.every(isEmpty);
  if (isObject(value)) return Object.values(value).every(isEmpty);
  return value === undefined;
}

/**
 * The key a binding entry is named by: `binding`, or `name` for the kinds that
 * use it (rate limits). Null for an entry that is not a binding.
 */
function bindingKey(entry: unknown): 'binding' | 'name' | null {
  if (!isObject(entry)) return null;
  if (typeof entry.binding === 'string') return 'binding';
  if (typeof entry.name === 'string') return 'name';
  return null;
}

/** An absolute path relative to the repository, with `/` on every platform. */
function repoRelative(file: string, repoRoot: string): string {
  return path.relative(repoRoot, file).split(path.sep).join('/');
}

function normalizeArray(list: unknown[]): unknown {
  if (list.every((item) => typeof item === 'string')) {
    return [...(list as string[])].sort();
  }
  const keys = list.map(bindingKey);
  if (keys.every((k) => k !== null)) {
    const keyed: Record<string, unknown> = {};
    list.forEach((item, i) => {
      const { [keys[i] as string]: name, ...rest } = item as Record<
        string,
        unknown
      >;
      keyed[name as string] = normalizeValue(rest);
    });
    // Two entries under one name would collapse into one; compare the list
    // as it stands instead, so the duplicate shows.
    if (Object.keys(keyed).length === list.length) return keyed;
  }
  return list.map(normalizeValue);
}

function normalizeValue(value: unknown): unknown {
  if (Array.isArray(value)) return normalizeArray(value);
  if (isObject(value)) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, inner]) => !isEmpty(inner))
        .map(([key, inner]) => [key, normalizeValue(inner)]),
    );
  }
  return value;
}

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function diff(
  expected: unknown,
  built: unknown,
  field: string,
  out: Difference[],
): void {
  // Recurse into an absent side too, so every difference names one value.
  if (
    (isObject(expected) || isObject(built)) &&
    (isObject(expected) || expected === undefined) &&
    (isObject(built) || built === undefined)
  ) {
    const want = (expected ?? {}) as Record<string, unknown>;
    const got = (built ?? {}) as Record<string, unknown>;
    const keys = new Set([...Object.keys(want), ...Object.keys(got)]);
    // A binding on one side only that says nothing but its name.
    if (keys.size === 0 && expected !== built) {
      if (expected === undefined || built === undefined) {
        out.push({ field, expected, built });
      }
      return;
    }
    for (const key of [...keys].sort()) {
      diff(want[key], got[key], field ? `${field}.${key}` : key, out);
    }
    return;
  }
  if (!same(expected, built)) out.push({ field, expected, built });
}

/** The Build Output's Worker fields whose Wrangler name is a plain rename. */
const RENAMED_FIELDS: Record<string, string> = {
  compatibilityDate: 'compatibility_date',
  compatibilityFlags: 'compatibility_flags',
  workersDev: 'workers_dev',
  previewUrls: 'preview_urls',
};

/**
 * The Worker a Build Output deploys, in the terms `wrangler.toml` uses. A field,
 * trigger or binding with no translation here keeps its own name, so it shows as
 * a difference rather than passing unread. `wranglerFile` gives the migrations
 * directory of the database both name, and `entrypoint` is the source
 * `cloudflare.config.ts` names, which the output does not record.
 */
export function builtWorker(
  { root, worker, hasSourceMaps, otherWorkers, containers }: BuildOutput,
  wranglerFile: Record<string, unknown>,
  entrypoint: unknown,
): Record<string, unknown> {
  const { env, triggers, manifest, ...settings } = worker;
  const out: Record<string, unknown> = { entrypoint };
  for (const [key, value] of Object.entries(settings)) {
    out[RENAMED_FIELDS[key] ?? key] = value;
  }
  if (isObject(manifest)) out.main = manifest.mainModule;
  if (hasSourceMaps) out.upload_source_maps = true;
  // `producer` names the tool that wrote the output, and configures nothing.
  const { producer: _producer, buildContext, ...outputSettings } = root;
  out.build_output = outputSettings;
  out.other_workers = otherWorkers;
  out.containers = containers;
  // Only a production build of the site itself is ever deployed.
  const { isPreview, mode } = buildContext ?? {};
  if (mode !== 'production') out.build_mode = mode ?? '(not recorded)';
  if (isPreview) out.preview_build = true;

  const triggerList = (triggers ?? []) as Record<string, unknown>[];
  out.triggers = {
    crons: triggerList
      .filter((t) => t.type === 'scheduled')
      .map((t) => t.schedule),
    other: triggerList.filter((t) => t.type !== 'scheduled'),
  };

  const vars: Record<string, unknown> = {};
  const unknown: Record<string, unknown> = {};
  const lists: Record<string, Record<string, unknown>[]> = {
    d1_databases: [],
    kv_namespaces: [],
    r2_buckets: [],
    ratelimits: [],
  };
  const migrated = (wranglerFile.d1_databases ?? []) as Record<
    string,
    unknown
  >[];
  for (const [binding, entry] of Object.entries(env ?? {})) {
    const { type, ...rest } = entry as Record<string, unknown>;
    switch (type) {
      case 'text':
        vars[binding] = rest.value;
        break;
      case 'd1': {
        const { name, id, ...options } = rest;
        lists.d1_databases.push({
          binding,
          database_name: name,
          database_id: id,
          migrations_dir: migrated.find((d) => d.binding === binding)
            ?.migrations_dir,
          ...options,
        });
        break;
      }
      case 'kv':
        lists.kv_namespaces.push({ binding, ...rest });
        break;
      case 'r2': {
        const { name, ...options } = rest;
        lists.r2_buckets.push({ binding, bucket_name: name, ...options });
        break;
      }
      case 'rate-limit': {
        const { namespace, ...options } = rest;
        lists.ratelimits.push({
          name: binding,
          namespace_id: namespace,
          ...options,
        });
        break;
      }
      case 'ai':
      case 'images':
      case 'assets':
        // One each per Worker in Wrangler's terms; a second is kept as it is.
        if (out[type]) unknown[binding] = entry;
        else out[type] = { binding, ...rest };
        break;
      default:
        unknown[binding] = entry;
    }
  }
  return { ...out, vars, ...lists, env: unknown };
}

/**
 * The fields both files carry: the Worker's name and the stored data an operator
 * reaches through Wrangler (the database, the KV namespaces and the bucket).
 * Everything else about the Worker is in `cloudflare.config.ts` alone.
 */
const SHARED_FIELDS = ['name', 'd1_databases', 'kv_namespaces', 'r2_buckets'];

/**
 * Every shared field where the build, which comes from `cloudflare.config.ts`,
 * differs from `wrangler.toml`: `expected` is `wrangler.toml`'s value, `built`
 * the other file's. A shared field missing from either file is a difference.
 */
export function configFileDifferences(
  built: Record<string, unknown>,
  wranglerFile: Record<string, unknown>,
): Difference[] {
  const shared = (config: Record<string, unknown>) =>
    normalizeValue(
      Object.fromEntries(SHARED_FIELDS.map((key) => [key, config[key]])),
    );
  const out: Difference[] = [];
  diff(shared(wranglerFile), shared(built), '', out);
  return out;
}

/** The fields `wrangler.toml` holds that no operator command reads. */
export function strayWranglerFields(
  wranglerFile: Record<string, unknown>,
): string[] {
  return Object.keys(wranglerFile)
    .filter((key) => !SHARED_FIELDS.includes(key))
    .sort();
}

/**
 * Every field where the built Worker (`builtWorker`'s) differs from
 * `EXPECTED_WORKER`. Empty when they agree.
 */
export function contractDifferences(
  built: Record<string, unknown>,
): Difference[] {
  const out: Difference[] = [];
  diff(normalizeValue(EXPECTED_WORKER), normalizeValue(built), '', out);
  return out;
}

function show(value: unknown): string {
  return value === undefined ? '(absent)' : JSON.stringify(value);
}

/** The failure message: one block per field, expected then built. */
export function formatDifferences(differences: Difference[]): string {
  return [
    `The built Worker's configuration differs from production's in ${differences.length} field${differences.length === 1 ? '' : 's'}:`,
    '',
    ...differences.flatMap((d) => [
      `  ${d.field}`,
      `    expected: ${show(d.expected)}`,
      `    built:    ${show(d.built)}`,
    ]),
    '',
    'A deliberate change edits EXPECTED_WORKER in scripts/check-worker-config.ts',
    'in the same PR; anything else is drift to fix before it deploys.',
  ].join('\n');
}

/** The failure message when the two configuration files disagree. */
function formatFileDifferences(differences: Difference[]): string {
  return [
    `wrangler.toml and cloudflare.config.ts disagree in ${differences.length} field${differences.length === 1 ? '' : 's'}:`,
    '',
    ...differences.flatMap((d) => [
      `  ${d.field}`,
      `    wrangler.toml:        ${show(d.expected)}`,
      `    cloudflare.config.ts: ${show(d.built)}`,
    ]),
    '',
    'The site is built from cloudflare.config.ts; D1 migrations and the operator',
    'commands read wrangler.toml. Make the same change in both.',
  ].join('\n');
}

/** The failure message when `wrangler.toml` holds more than the shared fields. */
function formatStrayFields(fields: string[]): string {
  return [
    `wrangler.toml holds fields that belong only in cloudflare.config.ts: ${fields.join(', ')}`,
    '',
    'The site is built from cloudflare.config.ts, and no operator command reads',
    'them from wrangler.toml. Set them in cloudflare.config.ts and remove them here.',
  ].join('\n');
}

function readBuildOutput(dir: string): BuildOutput {
  const json = (file: string) =>
    JSON.parse(readFileSync(path.join(dir, file), 'utf8'));
  const folders = (name: string) =>
    existsSync(path.join(dir, name)) ? readdirSync(path.join(dir, name)) : [];
  const worker = `workers/${DEPLOYED_WORKER}`;
  return {
    root: json('config.json'),
    worker: json(`${worker}/worker.config.json`),
    hasSourceMaps:
      globSync('**/*.map', { cwd: path.join(dir, worker, 'bundle') }).length >
      0,
    otherWorkers: folders('workers').filter(
      (name) => name !== DEPLOYED_WORKER && name !== PRERENDER_WORKER,
    ),
    containers: folders('containers'),
  };
}

/** The entrypoint `cloudflare.config.ts` gives a production build. */
async function configuredEntrypoint(file: string): Promise<unknown> {
  const { default: config } = await import(pathToFileURL(file).href);
  const { worker } = await config({ mode: 'production' });
  return worker.entrypoint;
}

async function main(): Promise<void> {
  const outputDir = path.resolve(REPO_ROOT, process.argv[2] ?? BUILD_OUTPUT);
  let output: BuildOutput;
  try {
    output = readBuildOutput(outputDir);
  } catch (error) {
    console.error(
      `check-worker-config: cannot read ${outputDir}; run \`npm run build\` first.\n` +
        `  ${(error as Error).message}`,
    );
    process.exit(1);
  }
  const wranglerFile = parse(
    readFileSync(
      path.resolve(REPO_ROOT, process.argv[3] ?? 'wrangler.toml'),
      'utf8',
    ),
  );

  const entrypoint = await configuredEntrypoint(
    path.resolve(REPO_ROOT, process.argv[4] ?? 'cloudflare.config.ts'),
  );

  const built = builtWorker(output, wranglerFile, entrypoint);
  const contract = contractDifferences(built);
  const files = configFileDifferences(built, wranglerFile);
  const stray = strayWranglerFields(wranglerFile);
  if (contract.length === 0 && files.length === 0 && stray.length === 0) {
    console.log(
      `check-worker-config: ${repoRelative(outputDir, REPO_ROOT)} matches the production Worker, and wrangler.toml agrees.`,
    );
    return;
  }
  if (contract.length > 0) {
    console.error(`\ncheck-worker-config: ${formatDifferences(contract)}\n`);
  }
  if (files.length > 0) {
    console.error(`\ncheck-worker-config: ${formatFileDifferences(files)}\n`);
  }
  if (stray.length > 0) {
    console.error(`\ncheck-worker-config: ${formatStrayFields(stray)}\n`);
  }
  process.exit(1);
}

// Import-safe: the comparison is unit-tested, and the IO shell runs only when
// this file is the entry point (`pathToFileURL`, so it matches on Windows).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main();
