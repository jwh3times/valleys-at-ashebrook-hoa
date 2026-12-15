### Added

- Two npm scripts carry the Workers Builds deploy commands (#872): `npm run workers-builds:deploy`
  for `main` and `npm run workers-builds:upload` for every other branch, which uploads a version
  and deploys nothing. They run the same `wrangler` commands the build triggers run today, against
  the same built config. Once the triggers call them, the deploy tool changes in a reviewed PR
  rather than only in the dashboard, which the move to `@astrojs/cloudflare` 15 and the `cf` CLI
  (#868) relies on. The agent confirmation hook asks before either script runs on a dev machine.
