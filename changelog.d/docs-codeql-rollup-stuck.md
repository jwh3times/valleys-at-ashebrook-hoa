### Changed

- `docs/agents/merging.md` now records a `CodeQL` rollup check that stays `queued` after every
  `Analyze (…)` job passed and the analyses registered with no alerts: `land` waits on it as
  pending and the PR shows `UNSTABLE`. On #712 it sat queued for over an hour, and one empty commit
  cleared it. No change to the site itself.
