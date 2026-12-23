// The `pages` check (#716): Playwright and axe against the built Worker, served
// locally by scripts/serve-build.ts, one server per settings pass. Run it through
// `npm run test:pages`, which builds, migrates and seeds first; running
// `playwright test` alone finds no seeded state.
import { defineConfig } from '@playwright/test';
import {
  PASSES,
  PORTS,
  baseUrl,
  devVarsFile,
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
      'node --experimental-strip-types scripts/serve-build.ts',
      `--state "${persistDir(pass)}"`,
      `--dev-vars "${devVarsFile(pass)}"`,
      `--port ${PORTS[pass].http}`,
      `--inspector-port ${PORTS[pass].inspector}`,
    ].join(' '),
    url: `${baseUrl(pass)}/`,
    reuseExistingServer: false,
    timeout: 120_000,
  })),
});
