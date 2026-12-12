# Test proof

Settings the shared `test-prover` skill reads (installed from `jwh3times/skills`, ADR 0029): how it
runs one test on its own here, and how it tells a run that tested nothing from a pass. Each `##`
heading is one setting. The account of how a test here passes without proving anything is
[`verification.md`](./verification.md), the default `Guide`.

## Test commands

- repo root: the jsdom suite (`npm test`), `src/**/*.{test,spec}.{ts,tsx}` and
  `test/**/*.test.{ts,tsx}` except `test/server/**` (the `include` in `vitest.config.ts`).
  - One file: `npx vitest run <file>`; one test by name: `npx vitest run <file> -t "<name>"`.
  - The count is Vitest's `Tests  N passed (N)` line, which `mutate.mjs` reads already.
  - The scratch worktree links `node_modules`.
- repo root: the Workers suite (`npm run test:server`), `test/server/**/*.test.ts`, run by
  `@cloudflare/vitest-plugin` in Miniflare with local D1, KV and R2.
  - One file: `npx vitest run --config vitest.workers.config.ts <file>`; one test by name: the same
    with `-t "<name>"`.
  - The count is the same Vitest line.
  - The scratch worktree links `node_modules`. It has no `.dev.vars`, so the pool sees only the
    `bindings` in `vitest.workers.config.ts`, as in CI. Never run two Workers-suite runs at once
    ([workstation](./workstation.md)).
- repo root: the `pages` check (`npm run test:pages`), the Playwright files under `test/pages/`
  ([verification](./verification.md#the-pages-check)).
  - It runs as a whole: `npm run test:pages` builds, seeds and starts its own servers. Pass
    `-- --no-build` to reuse `dist/` when only `test/pages/` changed.
  - One test by name: `npm run test:pages -- --no-build -g "<name>"`. A filtered run skips the
    stale-row check, so a mutation that should make a known row stale needs the full run.
  - The count is Playwright's `N passed` line.
  - `ports: 8791, 8792, 9291, 9292`, the HTTP and inspector ports of the two wrangler servers the
    harness starts (`PORTS` in `test/pages/harness.ts`). The config never reuses a server, so a
    busy port already fails the run; `mutate.mjs` refuses it first and names the port.
  - The scratch worktree links `node_modules`; the browser needs
    `npx playwright install --only-shell chromium` once per machine.
- repo root: `scripts/*.test.mjs`, node's built-in test runner.
  - One file: `node --test <file>`; one test by name:
    `node --test --test-name-pattern="<name>" <file>`, with `<name>` regex-escaped.
  - The count is node's `ℹ tests N` line, which `mutate.mjs` reads already.
  - The scratch worktree links `node_modules`.
