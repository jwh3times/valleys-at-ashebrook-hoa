### Added

- `docs/agents/merging.md` now warns never to write the skip marker in a commit message or a PR
  title, since GitHub and Workers Builds skip every check for a head commit whose message contains
  it, and a PR title carrying it would leave the merge untagged (#615). Its "When a check
  misbehaves" list gains the case where `build` and the Changelog check never start on a PR, with
  the remedy #612 used: an empty commit with a clean message, never a force-push.
  `docs/agents/ci-and-release.md` points there. No site behavior changes.
