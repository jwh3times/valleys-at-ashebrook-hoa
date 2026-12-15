import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import {
  contractDifferences,
  formatDifferences,
} from '../../scripts/check-worker-config';

// The Worker config contract (#871): the built Worker's deployed configuration
// must equal today's production Worker, field for field.
//
// `todaysBuild` is a literal copy of `dist/server/wrangler.json` as
// `npm run build` emitted it on 2026-12-15 (@astrojs/cloudflare 14.4.11,
// @cloudflare/vite-plugin 1.72.1, wrangler 4.173.1), with only the absolute
// `configPath`/`userConfigPath` replaced. It is written out here, not read
// from the expectation, so the two are independent sources.

const REPO = '/repo';
const PATHS = { configDir: '/repo/dist/server', repoRoot: REPO };

function todaysBuild(): Record<string, any> {
  return {
    configPath: '/repo/wrangler.toml',
    userConfigPath: '/repo/wrangler.toml',
    topLevelName: 'valleys-at-ashebrook-hoa',
    definedEnvironments: [],
    compatibility_date: '2026-06-01',
    compatibility_flags: ['nodejs_compat'],
    jsx_factory: 'React.createElement',
    jsx_fragment: 'React.Fragment',
    rules: [{ type: 'ESModule', globs: ['**/*.js', '**/*.mjs'] }],
    name: 'valleys-at-ashebrook-hoa',
    main: 'entry.mjs',
    triggers: { crons: ['0 7 * * *', '*/15 * * * *'] },
    assets: { binding: 'ASSETS', directory: '../client' },
    workers_dev: false,
    preview_urls: false,
    vars: {
      BETTER_AUTH_URL: 'https://ashebrookresidents.com',
      TURNSTILE_SITE_KEY: '0x4AAAAAADt_bUgYAEN03njN',
      WEB3FORMS_KEY: 'ad82b2e5-ff8c-49dd-82fb-50bf90272b55',
      AI_SEARCH_INSTANCE: 'ashebrook-ai-docs-search',
      R2_SWEEP_DELETE: 'true',
    },
    durable_objects: { bindings: [] },
    workflows: [],
    migrations: [],
    exports: {},
    kv_namespaces: [
      { binding: 'KV', id: 'f778a5efde9f42e491ea3f35fe2a007e' },
      { binding: 'SESSION', id: '1974eb0f5ccd4c4e9c12bdde96308e72' },
    ],
    cloudchamber: {},
    send_email: [],
    queues: { producers: [], consumers: [] },
    connect: [],
    r2_buckets: [{ binding: 'DOCS', bucket_name: 'ashebrook-hoa-docs' }],
    d1_databases: [
      {
        binding: 'DATABASE',
        database_name: 'ashebrook-hoa',
        database_id: '8abbb40e-5436-4884-b3af-583d92368fe0',
        migrations_dir: '../../src/server/db/migrations',
      },
    ],
    vectorize: [],
    ai_search_namespaces: [],
    ai_search: [],
    agent_memory: [],
    hyperdrive: [],
    services: [],
    analytics_engine_datasets: [],
    dispatch_namespaces: [],
    mtls_certificates: [],
    ai: { binding: 'AI' },
    images: { binding: 'IMAGES' },
    pipelines: [],
    k2: [],
    secrets_store_secrets: [],
    artifacts: [],
    unsafe_hello_world: [],
    flagship: [],
    realtimekit: [],
    worker_loaders: [],
    ratelimits: [
      {
        name: 'SEARCH_RATE_LIMITER',
        namespace_id: '7340',
        simple: { limit: 60, period: 60 },
      },
    ],
    vpc_services: [],
    vpc_networks: [],
    oidc_tokens: [],
    logfwdr: { bindings: [] },
    upload_source_maps: true,
    observability: { enabled: true },
    python_modules: { exclude: ['**/*.pyc'] },
    previews: {
      kv_namespaces: [{ binding: 'SESSION' }],
      images: { binding: 'IMAGES' },
    },
    dev: {
      ip: '127.0.0.1',
      local_protocol: 'http',
      upstream_protocol: 'http',
      enable_containers: true,
      generate_types: false,
    },
    no_bundle: true,
  };
}

describe('contractDifferences', () => {
  it("reports nothing for today's build", () => {
    expect(contractDifferences(todaysBuild(), PATHS)).toEqual([]);
  });

  it('names a removed binding, with what was expected', () => {
    const built = todaysBuild();
    built.r2_buckets = [];
    expect(contractDifferences(built, PATHS)).toEqual([
      {
        field: 'r2_buckets.DOCS.bucket_name',
        expected: 'ashebrook-hoa-docs',
        built: undefined,
      },
    ]);
  });

  it('names a binding whose resource id changed, with both ids', () => {
    const built = todaysBuild();
    built.d1_databases[0].database_id = '00000000-0000-4000-8000-000000000000';
    expect(contractDifferences(built, PATHS)).toEqual([
      {
        field: 'd1_databases.DATABASE.database_id',
        expected: '8abbb40e-5436-4884-b3af-583d92368fe0',
        built: '00000000-0000-4000-8000-000000000000',
      },
    ]);
  });

  it('names a session store the adapter added without an id', () => {
    // Dropping SESSION from wrangler.toml makes the adapter add it back with
    // no id, which deploys a newly provisioned, empty namespace.
    const built = todaysBuild();
    built.kv_namespaces[1] = { binding: 'SESSION' };
    expect(contractDifferences(built, PATHS)).toEqual([
      {
        field: 'kv_namespaces.SESSION.id',
        expected: '1974eb0f5ccd4c4e9c12bdde96308e72',
        built: undefined,
      },
    ]);
  });

  it('names a binding the expectation does not hold', () => {
    const built = todaysBuild();
    built.queues.producers = [{ binding: 'JOBS', queue: 'jobs' }];
    expect(contractDifferences(built, PATHS)).toEqual([
      {
        field: 'queues.producers.JOBS.queue',
        expected: undefined,
        built: 'jobs',
      },
    ]);
  });

  it('names a removed cron', () => {
    const built = todaysBuild();
    built.triggers.crons = ['0 7 * * *'];
    expect(contractDifferences(built, PATHS)).toEqual([
      {
        field: 'triggers.crons',
        expected: ['*/15 * * * *', '0 7 * * *'],
        built: ['0 7 * * *'],
      },
    ]);
  });

  it('names a changed var', () => {
    const built = todaysBuild();
    built.vars.R2_SWEEP_DELETE = 'false';
    expect(contractDifferences(built, PATHS)).toEqual([
      { field: 'vars.R2_SWEEP_DELETE', expected: 'true', built: 'false' },
    ]);
  });

  it('names workers.dev and preview URLs turned on', () => {
    const built = todaysBuild();
    built.workers_dev = true;
    built.preview_urls = true;
    expect(contractDifferences(built, PATHS)).toEqual([
      { field: 'preview_urls', expected: false, built: true },
      { field: 'workers_dev', expected: false, built: true },
    ]);
  });

  it('names workers.dev left unset, which Wrangler deploys as on', () => {
    const built = todaysBuild();
    delete built.workers_dev;
    expect(contractDifferences(built, PATHS)).toEqual([
      { field: 'workers_dev', expected: false, built: undefined },
    ]);
  });

  it('names observability turned off', () => {
    const built = todaysBuild();
    built.observability = { enabled: false };
    expect(contractDifferences(built, PATHS)).toEqual([
      { field: 'observability.enabled', expected: true, built: false },
    ]);
  });

  it('names a changed compatibility date and entrypoint', () => {
    const built = todaysBuild();
    built.compatibility_date = '2026-12-01';
    built.main = 'index.js';
    expect(contractDifferences(built, PATHS)).toEqual([
      {
        field: 'compatibility_date',
        expected: '2026-06-01',
        built: '2026-12-01',
      },
      { field: 'main', expected: 'entry.mjs', built: 'index.js' },
    ]);
  });

  it('names a migrations directory that resolves elsewhere', () => {
    const built = todaysBuild();
    built.d1_databases[0].migrations_dir = '../../migrations';
    expect(contractDifferences(built, PATHS)).toEqual([
      {
        field: 'd1_databases.DATABASE.migrations_dir',
        expected: 'src/server/db/migrations',
        built: 'migrations',
      },
    ]);
  });

  it('ignores the order of bindings, crons and flags', () => {
    const built = todaysBuild();
    built.kv_namespaces.reverse();
    built.triggers.crons.reverse();
    expect(contractDifferences(built, PATHS)).toEqual([]);
  });

  it('ignores build tooling, build paths and empty binding kinds', () => {
    const built = todaysBuild();
    built.configPath = '/elsewhere/wrangler.toml';
    built.userConfigPath = '/elsewhere/wrangler.toml';
    built.assets.directory = '../static';
    built.no_bundle = false;
    built.dev = { ip: '0.0.0.0' };
    built.previews = { kv_namespaces: [{ binding: 'PREVIEW_ONLY' }] };
    // A Wrangler release that learns a new binding kind lists it empty.
    built.some_future_binding_kind = [];
    expect(contractDifferences(built, PATHS)).toEqual([]);
  });

  it('names a duplicate binding even when its last entry is right', () => {
    const built = todaysBuild();
    built.kv_namespaces.unshift({ binding: 'KV', id: 'wrong' });
    expect(contractDifferences(built, PATHS).map((d) => d.field)).toEqual([
      'kv_namespaces',
    ]);
  });

  it('names a field whose type changed, with both whole values', () => {
    const built = todaysBuild();
    built.workers_dev = { enabled: true };
    built.observability = true;
    expect(contractDifferences(built, PATHS)).toEqual([
      { field: 'observability', expected: { enabled: true }, built: true },
      { field: 'workers_dev', expected: false, built: { enabled: true } },
    ]);
  });

  it('names source maps no longer uploaded', () => {
    const built = todaysBuild();
    built.upload_source_maps = false;
    expect(contractDifferences(built, PATHS)).toEqual([
      { field: 'upload_source_maps', expected: true, built: false },
    ]);
  });

  it('names a dropped static-assets binding', () => {
    const built = todaysBuild();
    delete built.assets;
    expect(contractDifferences(built, PATHS)).toEqual([
      { field: 'assets.binding', expected: 'ASSETS', built: undefined },
    ]);
  });
});

describe('the check run on a built file', () => {
  const SCRIPT = path.resolve('scripts/check-worker-config.ts');
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'worker-config-'));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  function checkFile(file: string) {
    return spawnSync(
      process.execPath,
      ['--experimental-strip-types', '--no-warnings', SCRIPT, file],
      { encoding: 'utf8' },
    );
  }

  function run(config: Record<string, any>) {
    // The file lives outside the repository here, so point the migrations
    // directory at the repository's own, absolutely.
    const placed = structuredClone(config);
    placed.d1_databases[0].migrations_dir = path.resolve(
      'src/server/db/migrations',
    );
    const file = path.join(dir, 'wrangler.json');
    writeFileSync(file, JSON.stringify(placed));
    return checkFile(file);
  }

  it("passes today's build", () => {
    const result = run(todaysBuild());
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('matches the production Worker');
  });

  it('fails a drifted build, naming the field and both values', () => {
    const built = todaysBuild();
    built.preview_urls = true;
    const result = run(built);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      '  preview_urls\n    expected: false\n    built:    true',
    );
  });

  it('fails when there is no built file', () => {
    const result = checkFile(path.join(dir, 'missing.json'));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('run `npm run build` first');
  });
});

describe('formatDifferences', () => {
  it('names each field with the expected and the built value', () => {
    const message = formatDifferences([
      { field: 'workers_dev', expected: false, built: true },
      { field: 'kv_namespaces.SESSION.id', expected: 'abc', built: undefined },
    ]);
    expect(message).toContain("differs from production's in 2 fields");
    expect(message).toContain(
      '  workers_dev\n    expected: false\n    built:    true',
    );
    expect(message).toContain(
      '  kv_namespaces.SESSION.id\n    expected: "abc"\n    built:    (absent)',
    );
  });
});
