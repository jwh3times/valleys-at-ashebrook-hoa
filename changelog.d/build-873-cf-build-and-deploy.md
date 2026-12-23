### Changed

- The site builds and deploys with Cloudflare's `cf` CLI on `@astrojs/cloudflare` 15 (#873, ADR
  0032). `cloudflare.config.ts` now describes the Worker that ships, `npm run build` writes
  `.cloudflare/output/v1/`, and the deploy scripts send that output, refusing one built in any mode
  but production. The deployed Worker keeps every binding, cron, var and secret, and Cloudflare
  Workers Builds still deploys `main`. Wrangler and `wrangler.toml` stay for D1 migrations, type
  generation and the operator commands.
- A deploy from CI stops when it would undo a change made to the Worker in the Cloudflare dashboard,
  where Wrangler only warned.
- `npm run dev` needs `npx cf auth login` once per machine, because Workers AI is always remote and
  `cf` does not share Wrangler's sign-in.
- `npm run check:worker-config` reads the new build output against the same record of production. It
  also fails when `cloudflare.config.ts` and `wrangler.toml` disagree, the entrypoint included, and
  names a binding with no resource id, an account setting, a second Worker or a container.
- Dependency updates: `@astrojs/cloudflare` 14.4 → 15.0, with `astro`, `@astrojs/react` and
  `@cloudflare/vitest-plugin` raised to match. `cf`, `@cloudflare/vite-plugin`, `vite` and
  `smol-toml` are new development dependencies.

### Added

- `scripts/serve-build.ts` serves the built Worker locally with the values in `.dev.vars`. The
  `pages` check and the webhook rehearsal in `SETUP.md` use it in place of `wrangler dev`.
