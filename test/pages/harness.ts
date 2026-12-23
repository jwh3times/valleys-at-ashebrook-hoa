// Where the `pages` harness keeps its servers and state. Shared by
// playwright.config.ts, the specs and scripts/test-pages.ts.

import type { Caller, Pass } from './routes.ts';

export const PASSES: Pass[] = ['default', 'flags'];

/** Everything the harness writes, under the gitignored `.wrangler/`. */
export const HARNESS_DIR = '.wrangler/pages';

/**
 * One built Worker per pass, each on its own local D1, KV and R2. Ports stay
 * clear of `npm run dev` (4321) and Wrangler's default (8787).
 */
export const PORTS: Record<Pass, { http: number; inspector: number }> = {
  default: { http: 8791, inspector: 9291 },
  flags: { http: 8792, inspector: 9292 },
};

export const baseUrl = (pass: Pass): string =>
  `http://localhost:${PORTS[pass].http}`;

export const persistDir = (pass: Pass): string => `${HARNESS_DIR}/${pass}`;
/** The pass's local secrets; `scripts/serve-build.ts` needs this file name. */
export const devVarsFile = (pass: Pass): string =>
  `${persistDir(pass)}/.dev.vars`;
export const authFile = (pass: Pass, caller: Exclude<Caller, 'visitor'>) =>
  `${HARNESS_DIR}/auth/${pass}-${caller}.json`;
export const OBSERVED_DIR = `${HARNESS_DIR}/observed`;
export const SCREENSHOT_DIR = `${HARNESS_DIR}/screenshots`;
/** The route files whose pages this run screenshots (JSON array). */
export const SCREENSHOT_LIST = `${HARNESS_DIR}/screenshot-routes.json`;
export const KNOWN_LIST = 'test/pages/known-violations.json';

/** Written by `npm run build`; there is a build to serve when it exists. */
export const BUILD_OUTPUT_CONFIG = '.cloudflare/output/v1/config.json';
