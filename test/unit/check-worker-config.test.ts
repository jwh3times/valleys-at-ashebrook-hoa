import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import {
  builtWorker,
  configFileDifferences,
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
// from the expectation, so the two are independent sources. Wrangler deployed
// that file; since #873 `cf` deploys the Build Output below, which must describe
// the same Worker.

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

/**
 * A literal copy of the configuration in `.cloudflare/output/v1/` as
 * `npm run build` emitted it on 2026-12-22 (@astrojs/cloudflare 15.0.0,
 * @cloudflare/vite-plugin 2.2.3).
 */
function todaysOutput(): Record<string, any> {
  return {
    root: {
      producer: { name: '@cloudflare/vite-plugin', version: '2.2.3' },
      buildContext: { isPreview: false, mode: 'production' },
    },
    worker: {
      name: 'valleys-at-ashebrook-hoa',
      compatibilityDate: '2026-06-01',
      compatibilityFlags: ['nodejs_compat'],
      triggers: [
        { type: 'scheduled', schedule: '0 7 * * *' },
        { type: 'scheduled', schedule: '*/15 * * * *' },
      ],
      observability: { enabled: true },
      workersDev: false,
      previewUrls: false,
      env: {
        BETTER_AUTH_URL: {
          type: 'text',
          value: 'https://ashebrookresidents.com',
        },
        TURNSTILE_SITE_KEY: { type: 'text', value: '0x4AAAAAADt_bUgYAEN03njN' },
        WEB3FORMS_KEY: {
          type: 'text',
          value: 'ad82b2e5-ff8c-49dd-82fb-50bf90272b55',
        },
        AI_SEARCH_INSTANCE: { type: 'text', value: 'ashebrook-ai-docs-search' },
        R2_SWEEP_DELETE: { type: 'text', value: 'true' },
        DATABASE: {
          type: 'd1',
          name: 'ashebrook-hoa',
          id: '8abbb40e-5436-4884-b3af-583d92368fe0',
        },
        KV: { type: 'kv', id: 'f778a5efde9f42e491ea3f35fe2a007e' },
        SESSION: { type: 'kv', id: '1974eb0f5ccd4c4e9c12bdde96308e72' },
        DOCS: { type: 'r2', name: 'ashebrook-hoa-docs' },
        AI: { type: 'ai' },
        IMAGES: { type: 'images' },
        SEARCH_RATE_LIMITER: {
          type: 'rate-limit',
          namespace: '7340',
          simple: { limit: 60, period: 60 },
        },
        ASSETS: { type: 'assets' },
      },
      manifest: { type: 'partial', mainModule: 'entry.mjs', modules: {} },
    },
    hasSourceMaps: true,
  };
}

/** `wrangler.toml` on the same day, parsed. Written out, not read. */
function todaysWranglerFile(): Record<string, any> {
  return {
    name: 'valleys-at-ashebrook-hoa',
    main: 'src/worker.ts',
    compatibility_date: '2026-06-01',
    compatibility_flags: ['nodejs_compat'],
    workers_dev: false,
    preview_urls: false,
    observability: { enabled: true },
    triggers: { crons: ['0 7 * * *', '*/15 * * * *'] },
    vars: {
      BETTER_AUTH_URL: 'https://ashebrookresidents.com',
      TURNSTILE_SITE_KEY: '0x4AAAAAADt_bUgYAEN03njN',
      WEB3FORMS_KEY: 'ad82b2e5-ff8c-49dd-82fb-50bf90272b55',
      AI_SEARCH_INSTANCE: 'ashebrook-ai-docs-search',
      R2_SWEEP_DELETE: 'true',
    },
    ai: { binding: 'AI' },
    images: { binding: 'IMAGES' },
    ratelimits: [
      {
        name: 'SEARCH_RATE_LIMITER',
        namespace_id: '7340',
        simple: { limit: 60, period: 60 },
      },
    ],
    d1_databases: [
      {
        binding: 'DATABASE',
        database_name: 'ashebrook-hoa',
        database_id: '8abbb40e-5436-4884-b3af-583d92368fe0',
        migrations_dir: 'src/server/db/migrations',
      },
    ],
    kv_namespaces: [
      { binding: 'KV', id: 'f778a5efde9f42e491ea3f35fe2a007e' },
      { binding: 'SESSION', id: '1974eb0f5ccd4c4e9c12bdde96308e72' },
    ],
    r2_buckets: [{ binding: 'DOCS', bucket_name: 'ashebrook-hoa-docs' }],
  };
}

// `wrangler.toml` sits at the repository root, and so do its relative paths.
const ROOT_PATHS = { configDir: REPO, repoRoot: REPO };

/** What the contract check says of a Build Output beside a Wrangler file. */
function outputDifferences(
  output = todaysOutput(),
  wranglerFile = todaysWranglerFile(),
) {
  return contractDifferences(
    builtWorker(output as any, wranglerFile),
    ROOT_PATHS,
  );
}

describe('the contract on the Build Output cf deploys (#873)', () => {
  it("reports nothing for today's output", () => {
    expect(outputDifferences()).toEqual([]);
  });

  it('names a changed resource id, bucket, var and cron', () => {
    const output = todaysOutput();
    output.worker.env.DATABASE.id = '00000000-0000-4000-8000-000000000000';
    output.worker.env.DOCS.name = 'another-bucket';
    output.worker.env.R2_SWEEP_DELETE.value = 'false';
    output.worker.triggers.pop();
    expect(outputDifferences(output).map((d) => [d.field, d.built])).toEqual([
      [
        'd1_databases.DATABASE.database_id',
        '00000000-0000-4000-8000-000000000000',
      ],
      ['r2_buckets.DOCS.bucket_name', 'another-bucket'],
      ['triggers.crons', ['0 7 * * *']],
      ['vars.R2_SWEEP_DELETE', 'false'],
    ]);
  });

  it('names workers.dev, preview URLs and observability changed', () => {
    const output = todaysOutput();
    delete output.worker.workersDev;
    output.worker.previewUrls = true;
    output.worker.observability.enabled = false;
    expect(outputDifferences(output)).toEqual([
      { field: 'observability.enabled', expected: true, built: false },
      { field: 'preview_urls', expected: false, built: true },
      { field: 'workers_dev', expected: false, built: undefined },
    ]);
  });

  it('names a session store the adapter added without an id', () => {
    const output = todaysOutput();
    output.worker.env.SESSION = { type: 'kv' };
    expect(outputDifferences(output)).toEqual([
      {
        field: 'kv_namespaces.SESSION.id',
        expected: '1974eb0f5ccd4c4e9c12bdde96308e72',
        built: undefined,
      },
    ]);
  });

  it('names a binding of a kind this Worker has none of', () => {
    const output = todaysOutput();
    output.worker.env.JOBS = { type: 'queue', name: 'jobs' };
    expect(outputDifferences(output)).toEqual([
      { field: 'env.JOBS.name', expected: undefined, built: 'jobs' },
      { field: 'env.JOBS.type', expected: undefined, built: 'queue' },
    ]);
  });

  it('names a setting and a trigger this Worker has none of', () => {
    const output = todaysOutput();
    output.worker.domains = ['example.com'];
    output.worker.triggers.push({ type: 'fetch', pattern: 'example.com/*' });
    expect(outputDifferences(output).map((d) => d.field)).toEqual([
      'domains',
      'triggers.other',
    ]);
  });

  it('names a secret the build declares, as a development build does', () => {
    const output = todaysOutput();
    output.root.buildContext.mode = 'development';
    output.worker.env.BETTER_AUTH_SECRET = { type: 'secret' };
    expect(outputDifferences(output)).toEqual([
      { field: 'build_mode', expected: undefined, built: 'development' },
      {
        field: 'env.BETTER_AUTH_SECRET.type',
        expected: undefined,
        built: 'secret',
      },
    ]);
  });

  it('names a build made for a Worker Preview', () => {
    const output = todaysOutput();
    output.root.buildContext.isPreview = true;
    expect(outputDifferences(output)).toEqual([
      { field: 'preview_build', expected: undefined, built: true },
    ]);
  });

  it('names a build that does not say how it was made', () => {
    const output = todaysOutput();
    output.root = {};
    expect(outputDifferences(output)).toEqual([
      { field: 'build_mode', expected: undefined, built: '(not recorded)' },
    ]);
  });

  it('names an option added to a database or a bucket', () => {
    const output = todaysOutput();
    output.worker.env.DATABASE.jurisdiction = 'eu';
    output.worker.env.DOCS.jurisdiction = 'eu';
    expect(outputDifferences(output)).toEqual([
      {
        field: 'd1_databases.DATABASE.jurisdiction',
        expected: undefined,
        built: 'eu',
      },
      {
        field: 'r2_buckets.DOCS.jurisdiction',
        expected: undefined,
        built: 'eu',
      },
    ]);
  });

  it('names a second AI binding, listed before the one expected', () => {
    const output = todaysOutput();
    output.worker.env = { OTHER_AI: { type: 'ai' }, ...output.worker.env };
    expect(outputDifferences(output)).toEqual([
      { field: 'ai.binding', expected: 'AI', built: 'OTHER_AI' },
      { field: 'env.AI.type', expected: undefined, built: 'ai' },
    ]);
  });

  it('names source maps missing from the output', () => {
    const output = todaysOutput();
    output.hasSourceMaps = false;
    expect(outputDifferences(output)).toEqual([
      { field: 'upload_source_maps', expected: true, built: undefined },
    ]);
  });

  it('names a migrations directory changed in wrangler.toml, the only file that has one', () => {
    const wranglerFile = todaysWranglerFile();
    wranglerFile.d1_databases[0].migrations_dir = 'migrations';
    expect(outputDifferences(todaysOutput(), wranglerFile)).toEqual([
      {
        field: 'd1_databases.DATABASE.migrations_dir',
        expected: 'src/server/db/migrations',
        built: 'migrations',
      },
    ]);
  });
});

describe('configFileDifferences', () => {
  function differences(
    output = todaysOutput(),
    wranglerFile = todaysWranglerFile(),
  ) {
    return configFileDifferences(
      builtWorker(output as any, wranglerFile),
      wranglerFile,
      ROOT_PATHS,
    );
  }

  it("reports nothing for today's two files", () => {
    expect(differences()).toEqual([]);
  });

  it.each<[string, (file: Record<string, any>) => void, string]>([
    ['the Worker name', (w) => (w.name = 'other'), 'name'],
    [
      'the D1 database name',
      (w) => (w.d1_databases[0].database_name = 'other'),
      'd1_databases.DATABASE.database_name',
    ],
    [
      'the D1 database id',
      (w) => (w.d1_databases[0].database_id = 'other'),
      'd1_databases.DATABASE.database_id',
    ],
    [
      'a KV namespace id',
      (w) => (w.kv_namespaces[1].id = 'other'),
      'kv_namespaces.SESSION.id',
    ],
    [
      'the R2 bucket name',
      (w) => (w.r2_buckets[0].bucket_name = 'other'),
      'r2_buckets.DOCS.bucket_name',
    ],
    [
      'a var',
      (w) => (w.vars.R2_SWEEP_DELETE = 'other'),
      'vars.R2_SWEEP_DELETE',
    ],
    [
      'the compatibility date',
      (w) => (w.compatibility_date = 'other'),
      'compatibility_date',
    ],
  ])('names %s changed in wrangler.toml alone', (_what, change, field) => {
    const wranglerFile = todaysWranglerFile();
    change(wranglerFile);
    expect(differences(todaysOutput(), wranglerFile)).toContainEqual(
      expect.objectContaining({ field, expected: 'other' }),
    );
  });

  it('names a binding with no id that only wrangler.toml has', () => {
    const wranglerFile = todaysWranglerFile();
    wranglerFile.kv_namespaces.push({ binding: 'EXTRA' });
    expect(differences(todaysOutput(), wranglerFile)).toEqual([
      { field: 'kv_namespaces.EXTRA', expected: {}, built: undefined },
    ]);
  });

  it('reports nothing for a binding with no id that both files have', () => {
    const wranglerFile = todaysWranglerFile();
    wranglerFile.kv_namespaces.push({ binding: 'EXTRA' });
    const output = todaysOutput();
    output.worker.env.EXTRA = { type: 'kv' };
    expect(differences(output, wranglerFile)).toEqual([]);
  });

  it('names only a second database wrangler.toml lists first', () => {
    const wranglerFile = todaysWranglerFile();
    wranglerFile.d1_databases.unshift({
      binding: 'OTHER',
      database_id: 'abc',
      migrations_dir: 'elsewhere',
    });
    expect(
      differences(todaysOutput(), wranglerFile).map((d) => d.field),
    ).toEqual([
      'd1_databases.OTHER.database_id',
      'd1_databases.OTHER.migrations_dir',
    ]);
  });

  it('names a binding only one of the files has', () => {
    const wranglerFile = todaysWranglerFile();
    wranglerFile.kv_namespaces.push({ binding: 'EXTRA', id: 'abc' });
    const output = todaysOutput();
    delete output.worker.env.AI;
    expect(differences(output, wranglerFile)).toEqual([
      { field: 'ai.binding', expected: 'AI', built: undefined },
      { field: 'kv_namespaces.EXTRA.id', expected: 'abc', built: undefined },
    ]);
  });
});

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

  it('names an extra binding that carries no id, which a deploy would create', () => {
    const built = todaysBuild();
    built.kv_namespaces.push({ binding: 'EXTRA' });
    expect(contractDifferences(built, PATHS)).toEqual([
      { field: 'kv_namespaces.EXTRA', expected: undefined, built: {} },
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

  function check(outputDir: string, wranglerFile = 'wrangler.toml') {
    return spawnSync(
      process.execPath,
      [
        '--experimental-strip-types',
        '--no-warnings',
        SCRIPT,
        outputDir,
        wranglerFile,
      ],
      { encoding: 'utf8' },
    );
  }

  /** Writes a Build Output as `npm run build` lays it out. */
  function write(output: Record<string, any>) {
    const worker = path.join(dir, 'workers/default');
    mkdirSync(path.join(worker, 'bundle/chunks'), { recursive: true });
    writeFileSync(path.join(dir, 'config.json'), JSON.stringify(output.root));
    writeFileSync(
      path.join(worker, 'worker.config.json'),
      JSON.stringify(output.worker),
    );
    writeFileSync(path.join(worker, 'bundle/entry.mjs'), '');
    if (output.hasSourceMaps) {
      writeFileSync(path.join(worker, 'bundle/entry.mjs.map'), '{}');
    }
    return dir;
  }

  it("passes today's output beside this repository's wrangler.toml", () => {
    const result = check(write(todaysOutput()));
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('matches the production Worker');
  });

  it('fails a drifted build, naming the field and both values', () => {
    const output = todaysOutput();
    output.worker.previewUrls = true;
    const result = check(write(output));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      '  preview_urls\n    expected: false\n    built:    true',
    );
  });

  it('fails a build without source maps', () => {
    const result = check(write({ ...todaysOutput(), hasSourceMaps: false }));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('upload_source_maps');
  });

  it('fails when wrangler.toml alone changed, naming both files', () => {
    const file = path.join(dir, 'other.toml');
    writeFileSync(
      file,
      readFileSync('wrangler.toml', 'utf8').replace(
        'bucket_name = "ashebrook-hoa-docs"',
        'bucket_name = "another-bucket"',
      ),
    );
    const result = check(write(todaysOutput()), file);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      [
        '  r2_buckets.DOCS.bucket_name',
        '    wrangler.toml:        "another-bucket"',
        '    cloudflare.config.ts: "ashebrook-hoa-docs"',
      ].join('\n'),
    );
  });

  it('fails when there is no build', () => {
    const result = check(path.join(dir, 'missing'));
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
