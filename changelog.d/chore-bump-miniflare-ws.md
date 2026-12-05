### Security

- **Closed the open Dependabot alert** (high) in `ws`, which could be made to exhaust memory by a
  flood of automatic pong responses before 8.23.0. `ws` is not in the deployed Worker: Cloudflare's
  local tooling pinned it, through `miniflare` and `@cloudflare/vite-plugin`, for the dev server
  and the Workers test pool. `wrangler` 4.171.0, `@cloudflare/vitest-plugin` 1.10.3 and
  `@cloudflare/vite-plugin` 1.72.1 bring `ws` 8.23.1, and with them `miniflare` 5.20261201.0-beta
  and `workerd` 1.20261201.1; the regenerated Worker types differ only in that `workerd` version.
  `npm audit` now finds no vulnerabilities. No change to the site itself.
