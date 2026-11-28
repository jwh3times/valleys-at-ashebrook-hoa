### Fixed

- `docs/agents/merging.md` now gives `gh pr merge <n> --merge`, the same command `land` runs,
  without `--delete-branch` (#637). GitHub already deletes the remote branch on merge, and `gh`'s
  local deletion also removed the directory of a linked worktree that had the PR branch checked out,
  ignored files included. `end-session` still cleans up merged local branches and worktrees after
  asking. No site behavior changes.
