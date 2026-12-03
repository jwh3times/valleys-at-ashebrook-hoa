// The `pages` check (#716): Playwright and axe against the built Worker under
// local `wrangler dev`, one server per settings pass. Run it through
// `npm run test:pages`, which builds, migrates and seeds first; running
// `playwright test` alone finds no seeded state.
import { resolve } from 'node:path';
import { defineConfig } from '@playwright/test';
import {
  PASSES,
  PORTS,
  WORKER_CONFIG,
  baseUrl,
  envFile,
  persistDir,
} from './test/pages/harness.ts';

export default defineConfig({
  testDir: 'test/pages',
  // A red is read with /ci-triage, never re-run (#700).
  retries: 0,
  forbidOnly: !!process.env.CI,
  fullyParallel: true,
  workers: 2,
  timeout: 120_000,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    browserName: 'chromium',
    trace: 'off',
  },
  projects: [
    { name: 'signin', testMatch: /signin\.setup\.ts$/ },
    ...PASSES.map((pass) => ({
      name: pass,
      testMatch: new RegExp(`${pass}\\.spec\\.ts$`),
      dependencies: ['signin'],
      use: { baseURL: baseUrl(pass) },
    })),
  ],
  webServer: PASSES.map((pass) => ({
    command: [
      'npx wrangler dev',
      `-c ${WORKER_CONFIG}`,
      '--local',
      // Absolute: Wrangler reads a relative --env-file against the config's
      // own folder (dist/server), where it finds nothing and says nothing.
      `--persist-to "${resolve(persistDir(pass))}"`,
      `--env-file "${resolve(envFile(pass))}"`,
      '--ip 127.0.0.1',
      `--port ${PORTS[pass].http}`,
      `--inspector-port ${PORTS[pass].inspector}`,
      '--show-interactive-dev-session=false',
    ].join(' '),
    url: `${baseUrl(pass)}/`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { WRANGLER_SEND_METRICS: 'false' },
  })),
});
