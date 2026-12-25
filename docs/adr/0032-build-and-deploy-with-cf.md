# ADR 0032: The Site Builds and Deploys with cf; Wrangler Keeps the Operator Commands

**Status:** Accepted; amended 2026-12-24 (see [Amendments](#amendments))
**Date:** 2026-12-22

`@astrojs/cloudflare` 15 builds only from `cloudflare.config.ts`, the typed configuration of
Cloudflare's `cf` CLI, and no longer writes the file `wrangler deploy` read. Staying on version 14
would have held `astro` and every `@astrojs/*` package back with it, because they share majors. So
the Worker is now described by `cloudflare.config.ts`, `npm run build` writes Cloudflare's Build
Output (`.cloudflare/output/v1/`), and `cf` deploys that output without building again. Cloudflare
Workers Builds still does the deploying, from `main`: [ADR 0004](./0004-deployment-via-cloudflare-workers-builds.md)
stands, and only the tool its deploy commands call has changed.

Wrangler stays for what an operator runs: D1 migrations, Worker secrets, the corpus and maintenance
scripts, and the generated Worker types. Those read `wrangler.toml`, which therefore stays complete.
Moving them as well would have changed how production data is written in the same step as how the
site ships, with no gain to the site.

The cost is two files that describe one Worker. If they named different databases, a migration would
reach one and the site another. `npm run check:worker-config` therefore compares them on every field
both carry, and compares the build with a fixed record of production, before anything deploys. A
change to a shared field is made in both files until the operator commands move and `wrangler.toml`
goes.

Three behaviours of the new tools shaped the configuration:

- **Local secrets are declared only for the dev server.** The Vite plugin drops a `.dev.vars` value
  the configuration does not name, and a plain var wins over one it does. `cloudflare.config.ts`
  declares the names in `.dev.vars` in `development` mode only. A build declares none, so a deploy
  neither requires nor changes the secrets the Worker holds.
- **Local data stays in `.wrangler/state`.** The plugin's default is `.cloudflare/state`, which would
  have separated `npm run dev` from the database Wrangler migrates.
- **`cf` is stricter than Wrangler in CI.** Where `wrangler deploy` warned and went on, `cf deploy`
  stops when the Worker was last changed in the dashboard in a way the deploy would undo, or through
  the script API. A dashboard edit can therefore fail the next deploy until the repository matches it.

## Amendments

**2026-12-24 (#874).** The Worker types moved to `cf`, and `wrangler.toml` no longer stays complete.
`cf workers types` generates the types from `cloudflare.config.ts` before every type check and lint
run, into a gitignored folder, so they cannot drift from the configuration and no generated file is
committed. With types gone, the Wrangler-run commands read only the Worker's name, the D1 database
with its migrations directory, the KV namespaces and the R2 bucket, so `wrangler.toml` holds only
those. `npm run check:worker-config` compares the two files on exactly those fields and fails when
`wrangler.toml` gains another, which nothing would read. #914 tracks moving those commands to `cf` and
retiring the file.
