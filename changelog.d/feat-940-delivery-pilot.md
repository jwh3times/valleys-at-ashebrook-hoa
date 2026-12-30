### Changed

- Maintainers can opt into a human-started delivery pilot for ready tickets after verifying
  both clients. UI changes wait for review unless explicitly lifted for that run. Migrations,
  Worker configuration and the production hook always wait for review. Claude Code and Codex
  deny commands that need production confirmation during delivery or when the hook cannot
  establish that the session is outside a run (#940).
