### Changed

- `docs/agents/verification.md` now says that a passing test prints no console output: Vitest 5's
  default reporter shows logs only from failing tests (`silent: 'passed-only'`), so a missing log
  line from a green test is not evidence its code path didn't run, and `--silent=false` shows it.
  This replaces the claim that `console.log` never shows in the Workers pool. Found while
  diagnosing #659. No change to the site itself.
