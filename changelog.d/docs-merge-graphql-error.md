### Changed

- `docs/agents/merging.md` records that when `gh pr merge` answers "GraphQL: Something went wrong
  while executing your query", nothing merged and the branch is not the cause: stop after the one
  retry `land` allows and run `land` again later, as cleared it on #835. No change to the site
  itself.
