/**
 * The Worker config contract (#871): fail when the built Worker's deployed
 * configuration differs from today's production Worker.
 *
 * `npm run build` emits the configuration Wrangler deploys,
 * `dist/server/wrangler.json`. This reads it and compares it, field by field,
 * with one fixed expectation, `EXPECTED_WORKER` below, which equals the
 * production Worker as `wrangler.toml` describes it. A wrong database id, a lost
 * cron or a `workers.dev` route turned back on then fails the `build` job before
 * Workers Builds can deploy it. A deliberate binding change edits the
 * expectation in the same PR.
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
 * The one input is `BUILT_CONFIG`; a different build output (#873) changes that
 * path, or the reader in `main`, and keeps the expectation and the comparison.
 *
 * Usage, offline and without credentials, after `npm run build`:
 *
 *   npm run check:worker-config
 *   node --experimental-strip-types scripts/check-worker-config.ts [config.json]
 *
 * Exits 1 naming each field that differs, with the expected and built values.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);

/** The deployed configuration `npm run build` emits, relative to the repository. */
export const BUILT_CONFIG = 'dist/server/wrangler.json';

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
  // Set by the Vite plugin because observability is on: source maps are
  // uploaded with the Worker, so Workers Logs shows source stack traces.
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
    for (const key of [...keys].sort()) {
      diff(want[key], got[key], field ? `${field}.${key}` : key, out);
    }
    return;
  }
  if (!same(expected, built)) out.push({ field, expected, built });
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

function main(): void {
  const file = path.resolve(REPO_ROOT, process.argv[2] ?? BUILT_CONFIG);
  let built: unknown;
  try {
    built = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    console.error(
      `check-worker-config: cannot read ${file}; run \`npm run build\` first.\n` +
        `  ${(error as Error).message}`,
    );
    process.exit(1);
  }

  const differences = contractDifferences(built, {
    configDir: path.dirname(file),
    repoRoot: REPO_ROOT,
  });
  if (differences.length === 0) {
    console.log(
      `check-worker-config: ${repoRelative(file, REPO_ROOT)} matches the production Worker.`,
    );
    return;
  }
  console.error(`\ncheck-worker-config: ${formatDifferences(differences)}\n`);
  process.exit(1);
}

// Import-safe: the comparison is unit-tested, and the IO shell runs only when
// this file is the entry point (`pathToFileURL`, so it matches on Windows).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main();
