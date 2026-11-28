### Fixed

- Three statements in `docs/agents/` match their sources again (#639). `dependabot.md` gives
  `@cloudflare/vite-plugin`'s current `wrangler` peer range, `^4.164.0`. `merging.md` names a Worker
  types regenerate commit for the workerd version read from the regenerated file's header, as the
  Playbook does, instead of the wrangler version in the local `node_modules`. `ci-and-release.md`'s
  pipeline diagram includes the `check-skills` and `check-docs` steps. No site behavior changes.
