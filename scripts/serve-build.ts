// Serve the built Worker locally: the `pages` harness starts one per settings
// pass (playwright.config.ts), and SETUP.md's webhook rehearsal runs it by hand.
//
//   node --experimental-strip-types scripts/serve-build.ts \
//     --state <dir> --dev-vars <file> --port <n> --inspector-port <n>
//
// It runs what `npm run build` wrote to `.cloudflare/output/v1/`, through the same
// Vite preview `astro preview` uses. `astro preview` itself would run without
// secrets: a build declares none, and the preview hands the Worker only the names
// its configuration declares. So this serves a copy of the output, under
// `--state`, whose configuration declares each name in `--dev-vars`; a name that
// is a plain var in the build (`BETTER_AUTH_URL`) is replaced the same way. The
// values stay in that file. No remote binding is touched.
import {
  cpSync,
  existsSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { parseArgs, parseEnv } from 'node:util';
import { cloudflare } from '@cloudflare/vite-plugin';
import { preview } from 'vite';

const OUTPUT = '.cloudflare/output/v1';
const WORKER_CONFIG = 'workers/default/worker.config.json';

const { values } = parseArgs({
  options: {
    state: { type: 'string' },
    'dev-vars': { type: 'string' },
    port: { type: 'string' },
    'inspector-port': { type: 'string' },
  },
});

function required(name: keyof typeof values): string {
  const value = values[name];
  if (!value) throw new Error(`serve-build: --${name} is required`);
  return value;
}

const state = path.resolve(required('state'));
const devVars = path.resolve(required('dev-vars'));
const port = Number(required('port'));
const inspectorPort = Number(required('inspector-port'));

if (path.basename(devVars) !== '.dev.vars') {
  // The preview looks for this one name in the folder it is given.
  throw new Error('serve-build: --dev-vars must name a file called .dev.vars');
}
if (!existsSync(path.join(OUTPUT, WORKER_CONFIG))) {
  throw new Error(`serve-build: no ${OUTPUT}; run \`npm run build\` first`);
}

const root = path.join(state, 'served-build');
rmSync(root, { recursive: true, force: true });
cpSync(OUTPUT, path.join(root, OUTPUT), { recursive: true });

const configFile = path.join(root, OUTPUT, WORKER_CONFIG);
const config = JSON.parse(readFileSync(configFile, 'utf8')) as {
  env?: Record<string, unknown>;
};
const names = Object.keys(parseEnv(readFileSync(devVars, 'utf8')));
config.env = {
  ...config.env,
  ...Object.fromEntries(names.map((name) => [name, { type: 'secret' }])),
};
writeFileSync(configFile, JSON.stringify(config));

const server = await preview({
  configFile: false,
  root,
  envDir: path.dirname(devVars),
  appType: 'mpa',
  // strictPort: a taken port fails here, rather than serving where nobody looks.
  preview: { host: '127.0.0.1', port, strictPort: true },
  plugins: [
    cloudflare({
      viteEnvironment: { name: 'ssr' },
      persistState: { path: state },
      inspectorPort,
      remoteBindings: false,
    }),
  ],
});
server.printUrls();
