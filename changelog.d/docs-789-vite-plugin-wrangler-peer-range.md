### Fixed

- Two dependency facts in `docs/agents/dependabot.md` match `package-lock.json` again (#789):
  `@cloudflare/vite-plugin`'s `wrangler` peer range is `^4.171.0`, and the root `wrangler` no longer
  lists `@cloudflare/workers-types` as an optional peer. No site behavior changes.
