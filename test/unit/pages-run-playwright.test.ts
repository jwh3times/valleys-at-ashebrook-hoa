// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { runPlaywright } from '../../test/pages/run-playwright';

/** The number of tests `playwright test --list` printed. */
function listed(args: string[]): number {
  const result = runPlaywright(['--list', ...args], 'pipe');
  const total = /Total: (\d+) tests? in/.exec(
    `${result.stdout}${result.stderr}`,
  );
  return total ? Number(total[1]) : 0;
}

describe('runPlaywright', () => {
  it('finds a test by a name that contains spaces (#811)', () => {
    expect(listed(['-g', 'header menus without JavaScript'])).toBeGreaterThan(
      0,
    );
  }, 60_000);

  it('passes a name holding shell characters through unchanged', () => {
    // A shell would read `|` as a pipe and `^` as an escape; as one regular
    // expression, this matches the same test.
    expect(listed(['-g', '^.*(header menus|no such test)'])).toBeGreaterThan(0);
  }, 60_000);
});
