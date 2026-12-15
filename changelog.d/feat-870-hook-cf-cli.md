### Added

- The agent confirmation hook now gates Cloudflare's `cf` CLI the way it gates Wrangler (#870),
  ahead of the move to `@astrojs/cloudflare` 15 (#868). Every `cf` command asks unless it only
  reads or works locally: `--help`, `--version` and any `--dry-run`, `build`, `dev` without remote
  bindings, `workers types` and `workers check`, `whoami`, `cli search`, `schema`, `docs`,
  `d1 migrations list`, list and get commands for D1, KV, R2 and Workers, and `d1 raw`,
  `d1 migrations apply`, KV writes and R2 object writes with `--local`. `deploy`,
  `workers versions create`, `workers triggers deploy`, `workers secrets …` and remote D1, KV and
  R2 writes ask with their own reasons. The program is found under either of its names (`cf`,
  `cloudflare`), in any case, with a folder, an extension or a version (`npx cf@latest`), and
  through `npx`, `npm exec`, compound commands and the PowerShell tool.

### Fixed

- The agent confirmation hook now gates a Wrangler command named with a version or in another
  case. `npx wrangler@latest deploy`, `npx wrangler@4 deploy`,
  `npm exec wrangler@latest -- deploy`, a versioned `d1 migrations apply --remote` and
  `WRANGLER.CMD deploy` reached production with no prompt, because the hook found Wrangler only by
  its exact name or `wrangler.cmd`. Wrangler now uses the same program finder as `cf`.

### Changed

- `.nvmrc` pins Node 26.15.0, the newest stable release (LTS), in place of 26.4.0. CI and local
  installs use it; the supported floor in `engines` stays `>=26.4.0`.
