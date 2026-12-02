### Changed

- `docs/agents/merging.md` now sets the shared `land` skill's `Deploys` setting to the
  `Workers Builds: valleys-at-ashebrook-hoa` check, so landing a PR waits for the Cloudflare Workers
  Builds deploy of the merge commit and reports its outcome, read-only. Before, `land` took the
  default `none` and did not watch the deploy. No change to the site itself.
