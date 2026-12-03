### Changed

- `docs/agents/verification.md` now records three traps in the local `pages` run: a `-g` filter
  with a space in it splits and matches no tests (#762), so filter on one word; a probe spec under
  `test/pages/` is skipped unless its name ends `<pass>.spec.ts`; and every run, filtered or not,
  deletes and rebuilds `.wrangler/pages/`, screenshots included, so copy out any you still need
  first. It also names the open-menu screenshots the header menus check saves. No change to the
  site itself.
