### Changed

- `SETUP.md` points at `docs/agents/migrations.md` for which migrations are not safe in either order
  with the deploy, instead of a list of its own that stopped at `0029` (#800).
- `docs/agents/verification.md` records where a migration test stops: at its own number prefix before
  the old rows are seeded, then at the next migration's. Applying every migration but its own first
  runs later ones too early.
- `docs/agents/ci-and-release.md` says what `gh pr update-branch` costs on a Dependabot PR: Dependabot
  stops maintaining the branch, so later conflicts are the owner's to resolve. It also records that
  CodeQL does not scan the head `@dependabot rebase` makes, as seen on #556.

### Fixed

- `docs/agents/migrations.md` counts the columns migration `0029` renames as five, not four, and no
  longer calls `0037`'s table rename still to come.
