### Changed

- `astro.config.mjs` now pins `astro dev` and `astro preview` to port 4321, the only localhost
  origin sign-in trusts. Astro still moves to the next port when 4321 is taken, and sign-in is
  refused there, so free 4321 instead. The hand-run `wrangler dev --test-scheduled` rehearsal in
  `SETUP.md` moves from port 8788 to 42000, because 8788 collides with another local project.
  `docs/agents/workstation.md` gains a Ports section listing this repository's local ports. No
  change to the site itself.
