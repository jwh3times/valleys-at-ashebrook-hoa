### Added

- CI's `build` job now checks the built Worker's deploy config against production's (#871), as
  `npm run check:worker-config`, right after `npm run build`. It compares the Worker name,
  entrypoint, compatibility date and flags, both cron triggers, the vars, every binding and the
  resource it points at, `workers.dev` and preview URLs off, observability on and source-map upload
  on, and fails naming each field that differs. A dropped binding, a lost cron or preview URLs
  turned on now fail the PR instead of reaching the deploy. It lands ahead of the move to
  `@astrojs/cloudflare` 15 (#868), whose new build output must pass the same check. A deliberate
  config change updates the check's expectation in the same PR.
