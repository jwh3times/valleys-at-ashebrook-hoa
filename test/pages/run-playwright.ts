// How scripts/test-pages.ts starts Playwright.

import { spawnSync, type SpawnSyncReturns } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

/**
 * Runs `playwright test` with `args`, each passed to Playwright as it is.
 *
 * No shell: joined into one command line, a test name such as
 * `-g "header menus without JavaScript"` split at its spaces and matched no
 * test (#811), and a shell read `|`, `^` or `(` in it. `npx` needs a shell on
 * Windows, so this runs Playwright's own CLI with this Node instead.
 */
export function runPlaywright(
  args: string[],
  stdio: 'inherit' | 'pipe' = 'inherit',
): SpawnSyncReturns<string> {
  return spawnSync(
    process.execPath,
    [require.resolve('@playwright/test/cli'), 'test', ...args],
    { stdio, encoding: 'utf8' },
  );
}
