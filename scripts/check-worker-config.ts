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
 * It then compares the same configuration with `wrangler.toml`
 * (`configFileDifferences`). The build comes from `cloudflare.config.ts`, while D1
 * migrations and the operator commands read `wrangler.toml`; were the two to name
 * different resources, a migration would reach one database and the site another.
 *
 * The comparison is exact on the deployed surface, with two exceptions, both
 * for fields that carry no deployed meaning:
 *
 * - `BUILD_TOOLING` lists the fields the toolchain writes about how it built and
 *   packaged the Worker (paths, module rules, local dev settings). They are
 *   dropped, each with its reason.
 * - An empty value (`[]`, `{}`, or an object holding only empty values) counts
 *   as absent. Wrangler's normalized output lists every binding kind it knows,
 *   empty, and each release adds kinds, so an empty kind binds nothing. A
 *   non-empty one is a binding, and must be in the expectation.
 *
 * Every other field the build emits is compared, so a binding the adapter adds
 * on its own (it adds SESSION, IMAGES and ASSETS when the Wrangler file lacks
 * them, SESSION without an id, which would auto-provision a new namespace) is
 * reported like any other drift.
 *
 * Binding lists are compared by binding name, not position, and lists of plain
 * strings (crons, compatibility flags) as sets. A relative `migrations_dir` is
 * resolved against the emitted file and compared relative to the repository.
 *
 * The migrations directory is only in `wrangler.toml`, because Wrangler applies
 * the migrations and `cloudflare.config.ts` has no field for it, so the contract
 * reads it from there.
 *
 * Usage, offline and without credentials, after `npm run build`:
 *
 *   npm run check:worker-config
 *   node --experimental-strip-types scripts/check-worker-config.ts [output] [wrangler.toml]
 *
 * Exits 1 naming each field that differs, with both values.
 */

import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse } from 'smol-toml';

const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);

/** The Build Output `npm run build` emits, relative to the repository. */
const BUILD_OUTPUT = '.cloudflare/output/v1';

/**
 * Today's production Worker. Vars only, as `wrangler.toml` publishes them:
 * secrets are set with `npm run secrets:put` and never appear in a build.
 * Binding lists are keyed by binding name.
 */
export const EXPECTED_WORKER = {
  name: 'valleys-at-ashebrook-hoa',
  // The adapter's bundle of src/worker.ts, relative to the emitted file.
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
  // The adapter's static-assets binding; its `directory` is a build path.
  assets: { binding: 'ASSETS' },
  // Source maps are uploaded with the Worker, so Workers Logs shows source stack
  // traces. `cf` uploads every map in the Build Output, so this says it has one.
  upload_source_maps: true,
};

/**
 * Fields the toolchain emits that describe the build, not the deployed Worker.
 */
const BUILD_TOOLING: Record<string, string> = {
  configPath: 'absolute path of the source Wrangler file on the build machine',
  userConfigPath:
    'absolute path of the Wrangler file the user named, on the build machine',
  topLevelName: 'Wrangler bookkeeping; `name` is compared',
  definedEnvironments: 'Wrangler bookkeeping; this Worker has no environments',
  jsx_factory:
    'JSX factory for bundling; the adapter ships prebuilt modules, never bundled again',
  jsx_fragment:
    'JSX fragment for bundling; the adapter ships prebuilt modules, never bundled again',
  rules: 'module rules for the prebuilt bundle',
  no_bundle: 'tells Wrangler the adapter already bundled the Worker',
  python_modules: 'Wrangler default for Python Workers',
  dev: 'local `wrangler dev` settings',
  previews:
    'bindings for Worker Previews, written by the adapter; this site deploys none and `preview_urls` is compared',
};

/** Fields inside a compared field that are build paths. */
const BUILD_PATHS: Record<string, string[]> = {
  assets: ['directory'],
};

export interface Difference {
  field: string;
  expected: unknown;
  built: unknown;
}

/** What the check reads of a Build Output (`readBuildOutput`). */
export interface BuildOutput {
  /** `config.json`: how the output was built. */
  root: { buildContext?: { isPreview?: boolean; mode?: string } };
  /** The deployed Worker's `worker.config.json`. */
  worker: Record<string, unknown>;
  hasSourceMaps: boolean;
}

export interface ConfigPaths {
  /** Directory of the emitted file, which its relative paths start from. */
  configDir: string;
  repoRoot: string;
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

function normalizeArray(list: unknown[], paths: ConfigPaths): unknown {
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
      keyed[name as string] = normalizeValue(rest, paths);
    });
    // Two entries under one name would collapse into one; compare the list
    // as it stands instead, so the duplicate shows.
    if (Object.keys(keyed).length === list.length) return keyed;
  }
  return list.map((item) => normalizeValue(item, paths));
}

function normalizeValue(value: unknown, paths: ConfigPaths): unknown {
  if (Array.isArray(value)) return normalizeArray(value, paths);
  if (isObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) {
      if (isEmpty(inner)) continue;
      if (key === 'migrations_dir' && typeof inner === 'string') {
        out[key] = repoRelative(
          path.resolve(paths.configDir, inner),
          paths.repoRoot,
        );
        continue;
      }
      out[key] = normalizeValue(inner, paths);
    }
    return out;
  }
  return value;
}

/** The deployed surface of an emitted configuration, in the expectation's shape. */
function deployedSurface(
  built: unknown,
  paths: ConfigPaths,
): Record<string, unknown> {
  if (!isObject(built)) return {};
  const kept: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(built)) {
    if (key in BUILD_TOOLING) continue;
    const dropped = BUILD_PATHS[key];
    kept[key] =
      dropped && isObject(value)
        ? Object.fromEntries(
            Object.entries(value).filter(([k]) => !dropped.includes(k)),
          )
        : value;
  }
  return normalizeValue(kept, paths) as Record<string, unknown>;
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
 * directory of the database both name.
 */
export function builtWorker(
  { root, worker, hasSourceMaps }: BuildOutput,
  wranglerFile: Record<string, unknown>,
): Record<string, unknown> {
  const { env, triggers, manifest, ...settings } = worker;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(settings)) {
    out[RENAMED_FIELDS[key] ?? key] = value;
  }
  if (isObject(manifest)) out.main = manifest.mainModule;
  if (hasSourceMaps) out.upload_source_maps = true;
  // Only a production build of the site itself is ever deployed.
  const { isPreview, mode } = root.buildContext ?? {};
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

/** Compared by the contract, but not by both files. */
const NOT_SHARED: Record<string, string> = {
  main: 'the source entrypoint in one, the bundle in the other',
  assets: 'added by the Astro adapter at build time',
  upload_source_maps: 'read from the Build Output, not configured',
};

/**
 * Every field where the build, which comes from `cloudflare.config.ts`, differs
 * from `wrangler.toml`: `expected` is `wrangler.toml`'s value, `built` the other
 * file's. `built` is `builtWorker`'s.
 */
export function configFileDifferences(
  built: Record<string, unknown>,
  wranglerFile: Record<string, unknown>,
  paths: ConfigPaths,
): Difference[] {
  const shared = (config: Record<string, unknown>) =>
    Object.fromEntries(
      Object.entries(deployedSurface(config, paths)).filter(
        ([key]) => !(key in NOT_SHARED),
      ),
    );
  const out: Difference[] = [];
  diff(shared(wranglerFile), shared(built), '', out);
  return out;
}

/**
 * Every field where the built configuration's deployed surface differs from
 * `EXPECTED_WORKER`. Empty when they agree.
 */
export function contractDifferences(
  built: unknown,
  paths: ConfigPaths,
): Difference[] {
  const out: Difference[] = [];
  // The expectation's paths are relative to the repository.
  const expectedPaths = { configDir: paths.repoRoot, repoRoot: paths.repoRoot };
  diff(
    normalizeValue(EXPECTED_WORKER, expectedPaths),
    deployedSurface(built, paths),
    '',
    out,
  );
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

function readBuildOutput(dir: string): BuildOutput {
  const json = (file: string) =>
    JSON.parse(readFileSync(path.join(dir, file), 'utf8'));
  const worker = 'workers/default';
  return {
    root: json('config.json'),
    worker: json(`${worker}/worker.config.json`),
    hasSourceMaps:
      globSync('**/*.map', { cwd: path.join(dir, worker, 'bundle') }).length >
      0,
  };
}

function main(): void {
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

  const paths = { configDir: REPO_ROOT, repoRoot: REPO_ROOT };
  const built = builtWorker(output, wranglerFile);
  const contract = contractDifferences(built, paths);
  const files = configFileDifferences(built, wranglerFile, paths);
  if (contract.length === 0 && files.length === 0) {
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
  process.exit(1);
}

// Import-safe: the comparison is unit-tested, and the IO shell runs only when
// this file is the entry point (`pathToFileURL`, so it matches on Windows).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main();
