### Changed

- The Worker's types come from `cloudflare.config.ts` (#874). `npm run check`, `npm run lint` and
  `npm run lint:fix` generate them first into the gitignored `.cloudflare/types/`, so a binding or
  var added to that file is typed with no other step. In a new checkout, an editor reports a missing
  type definition file until one of those scripts has run.
- `wrangler.toml` holds only what the operator commands that stay on Wrangler read: the Worker's
  name, the D1 database with its migrations directory, the KV namespaces and the R2 bucket.
  Everything else about the Worker is set in `cloudflare.config.ts` alone. The deployed Worker does
  not change.
- `npm run check:worker-config` compares the two files on those fields only, and fails when
  `wrangler.toml` gains any other. It also holds the Worker's entrypoint against the record of
  production, so a build that would drop the scheduled jobs still fails.
- The contact form's "Setup needed" message names `cloudflare.config.ts` as the one place to set the
  Web3Forms key.

### Removed

- The committed `worker-configuration.d.ts`, the `types:worker` and `types:worker:check` scripts, and
  the CI steps that regenerated the file and failed when it had drifted. A `wrangler` update no
  longer needs a regenerated types file.
