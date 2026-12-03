### Changed

- The `pages` check is now required on every pull request to `main`, beside `build` and the
  changelog check, and `docs/agents/merging.md` lists it. A branch opened before the check existed
  waits on it until `main` is merged in. No change to the site itself.
