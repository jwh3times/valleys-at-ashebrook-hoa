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
  strayWranglerFields,
} from '../../scripts/check-worker-config';

// The Worker config contract (#871): the built Worker's deployed configuration
// must equal today's production Worker, field for field. The fixtures are
// literal copies, not read from the expectation, so the two are independent.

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
    otherWorkers: [],
    containers: [],
  };
}

/** `wrangler.toml` since #874, parsed. Written out, not read. */
function todaysWranglerFile(): Record<string, any> {
  return {
    name: 'valleys-at-ashebrook-hoa',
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

/**
 * What the contract check says of a Build Output beside a Wrangler file and the
 * entrypoint `cloudflare.config.ts` names.
 */
function outputDifferences(
  output = todaysOutput(),
  wranglerFile = todaysWranglerFile(),
  config: { entrypoint?: string } = { entrypoint: 'src/worker.ts' },
) {
  return contractDifferences(
    builtWorker(output as any, wranglerFile, config.entrypoint),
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
    output.worker.previews = { images: { binding: 'IMAGES' } };
    output.worker.triggers.push({ type: 'fetch', pattern: 'example.com/*' });
    expect(outputDifferences(output).map((d) => d.field)).toEqual([
      'domains',
      'previews.images.binding',
      'triggers.other',
    ]);
  });

  it('names a setting on the whole output, such as another account', () => {
    const output = todaysOutput();
    output.root.settings = { accountId: 'another-account' };
    expect(outputDifferences(output)).toEqual([
      {
        field: 'build_output.settings.accountId',
        expected: undefined,
        built: 'another-account',
      },
    ]);
  });

  it('names another Worker or a container in the output', () => {
    const output = todaysOutput();
    output.otherWorkers = ['second'];
    output.containers = ['extra'];
    expect(outputDifferences(output)).toEqual([
      { field: 'containers', expected: undefined, built: ['extra'] },
      { field: 'other_workers', expected: undefined, built: ['second'] },
    ]);
  });

  it('names a removed binding, with what was expected', () => {
    const output = todaysOutput();
    delete output.worker.env.DOCS;
    delete output.worker.env.ASSETS;
    expect(outputDifferences(output)).toEqual([
      { field: 'assets.binding', expected: 'ASSETS', built: undefined },
      {
        field: 'r2_buckets.DOCS.bucket_name',
        expected: 'ashebrook-hoa-docs',
        built: undefined,
      },
    ]);
  });

  it('names an extra binding that carries no id, which a deploy would create', () => {
    const output = todaysOutput();
    output.worker.env.EXTRA = { type: 'kv' };
    expect(outputDifferences(output)).toEqual([
      { field: 'kv_namespaces.EXTRA', expected: undefined, built: {} },
    ]);
  });

  it('names a changed compatibility date and bundle entry', () => {
    const output = todaysOutput();
    output.worker.compatibilityDate = '2026-12-01';
    output.worker.manifest.mainModule = 'index.js';
    expect(outputDifferences(output)).toEqual([
      {
        field: 'compatibility_date',
        expected: '2026-06-01',
        built: '2026-12-01',
      },
      { field: 'main', expected: 'entry.mjs', built: 'index.js' },
    ]);
  });

  it('names a field whose type changed, with both whole values', () => {
    const output = todaysOutput();
    output.worker.workersDev = { enabled: true };
    output.worker.observability = true;
    expect(outputDifferences(output)).toEqual([
      { field: 'observability', expected: { enabled: true }, built: true },
      { field: 'workers_dev', expected: false, built: { enabled: true } },
    ]);
  });

  it('ignores the order of bindings and crons, and empty settings', () => {
    const output = todaysOutput();
    output.worker.env = Object.fromEntries(
      Object.entries(output.worker.env).reverse(),
    );
    output.worker.triggers.reverse();
    output.worker.tailConsumers = [];
    expect(outputDifferences(output)).toEqual([]);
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

  it.each([
    ['dropped', undefined],
    ['changed', 'src/other.ts'],
  ])('names an entrypoint %s in cloudflare.config.ts', (_what, entrypoint) => {
    // The adapter then bundles its own entry, with no `scheduled` handler, under
    // the same file name.
    expect(
      outputDifferences(todaysOutput(), todaysWranglerFile(), { entrypoint }),
    ).toEqual([
      { field: 'entrypoint', expected: 'src/worker.ts', built: entrypoint },
    ]);
  });
});

describe('configFileDifferences', () => {
  function differences(
    output = todaysOutput(),
    wranglerFile = todaysWranglerFile(),
  ) {
    return configFileDifferences(
      builtWorker(output as any, wranglerFile, 'src/worker.ts'),
      wranglerFile,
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
  ])('names %s changed in wrangler.toml alone', (_what, change, field) => {
    const wranglerFile = todaysWranglerFile();
    change(wranglerFile);
    expect(differences(todaysOutput(), wranglerFile)).toContainEqual(
      expect.objectContaining({ field, expected: 'other' }),
    );
  });

  it.each([
    ['the Worker name', 'name', ['name']],
    [
      'the database',
      'd1_databases',
      [
        'd1_databases.DATABASE.database_id',
        'd1_databases.DATABASE.database_name',
      ],
    ],
    [
      'the namespaces',
      'kv_namespaces',
      ['kv_namespaces.KV.id', 'kv_namespaces.SESSION.id'],
    ],
    ['the bucket', 'r2_buckets', ['r2_buckets.DOCS.bucket_name']],
  ])('names %s missing from wrangler.toml', (_what, key, fields) => {
    const wranglerFile = todaysWranglerFile();
    delete wranglerFile[key];
    const found = differences(todaysOutput(), wranglerFile);
    expect(found.map((d) => d.field)).toEqual(fields);
    expect(found.every((d) => d.expected === undefined)).toBe(true);
  });

  it('reports nothing for a field only cloudflare.config.ts carries', () => {
    // The contract holds these against production (above); wrangler.toml has none.
    const output = todaysOutput();
    output.worker.env.R2_SWEEP_DELETE.value = 'false';
    output.worker.triggers.pop();
    output.worker.compatibilityDate = '2026-12-01';
    delete output.worker.env.AI;
    expect(differences(output)).toEqual([]);
  });

  it('names a namespace wrangler.toml lists twice, even when the last is right', () => {
    const wranglerFile = todaysWranglerFile();
    wranglerFile.kv_namespaces.unshift({ binding: 'KV', id: 'wrong' });
    expect(
      differences(todaysOutput(), wranglerFile).map((d) => d.field),
    ).toEqual(['kv_namespaces']);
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
    delete output.worker.env.DOCS;
    expect(differences(output, wranglerFile)).toEqual([
      { field: 'kv_namespaces.EXTRA.id', expected: 'abc', built: undefined },
      {
        field: 'r2_buckets.DOCS.bucket_name',
        expected: 'ashebrook-hoa-docs',
        built: undefined,
      },
    ]);
  });
});

describe('strayWranglerFields', () => {
  it("reports nothing for today's wrangler.toml", () => {
    expect(strayWranglerFields(todaysWranglerFile())).toEqual([]);
  });

  it('names each field that belongs only in cloudflare.config.ts', () => {
    expect(
      strayWranglerFields({
        ...todaysWranglerFile(),
        vars: { R2_SWEEP_DELETE: 'true' },
        main: 'src/worker.ts',
      }),
    ).toEqual(['main', 'vars']);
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

  function check(
    outputDir: string,
    wranglerFile = 'wrangler.toml',
    configFile = 'cloudflare.config.ts',
  ) {
    return spawnSync(
      process.execPath,
      [
        '--experimental-strip-types',
        '--no-warnings',
        SCRIPT,
        outputDir,
        wranglerFile,
        configFile,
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

  it('fails when cloudflare.config.ts drops the entrypoint', () => {
    const file = path.join(dir, 'config.mts');
    writeFileSync(file, 'export default () => ({ worker: {} });');
    const result = check(write(todaysOutput()), 'wrangler.toml', file);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      [
        '  entrypoint',
        '    expected: "src/worker.ts"',
        '    built:    (absent)',
      ].join('\n'),
    );
  });

  it('fails when wrangler.toml gains a field no operator command reads', () => {
    const file = path.join(dir, 'other.toml');
    writeFileSync(
      file,
      `${readFileSync('wrangler.toml', 'utf8')}\n[vars]\nR2_SWEEP_DELETE = "true"\n`,
    );
    const result = check(write(todaysOutput()), file);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      'wrangler.toml holds fields that belong only in cloudflare.config.ts: vars',
    );
  });

  it('reads the entrypoint cloudflare.config.ts gives a production build', () => {
    const file = path.join(dir, 'config.mts');
    writeFileSync(
      file,
      `export default ({ mode }) => ({
        worker: {
          entrypoint: mode === 'production' ? 'src/worker.ts' : 'src/other.ts',
        },
      });`,
    );
    const result = check(write(todaysOutput()), 'wrangler.toml', file);
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
  });

  it('passes the prerender Worker, and fails any other Worker or container', () => {
    write(todaysOutput());
    mkdirSync(path.join(dir, 'workers/prerender'));
    expect(check(dir).status).toBe(0);
    mkdirSync(path.join(dir, 'workers/second'));
    mkdirSync(path.join(dir, 'containers/extra'), { recursive: true });
    const result = check(dir);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('built:    ["second"]');
    expect(result.stderr).toContain('built:    ["extra"]');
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
