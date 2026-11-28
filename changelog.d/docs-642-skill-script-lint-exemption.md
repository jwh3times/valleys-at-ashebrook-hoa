### Changed

- The agent docs say what `.oxlintrc.jsonc`'s override for byte-for-byte copies covers (#642). The
  shared scripts and the scripts inside installed skills keep their exemption from `eslint/no-shadow`
  and four other rules, since a fix belongs in `jwh3times/skills`, and `agent-skills.md` now says so
  and lists `scripts/guard.mjs` among the shared scripts. `AGENTS.md` says a rule can be turned off
  for several files through `overrides`, not just one. No site behavior changes.
