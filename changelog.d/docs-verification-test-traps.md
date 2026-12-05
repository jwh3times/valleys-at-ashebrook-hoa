### Changed

- `docs/agents/verification.md` records two traps in writing page tests. In a page rendered through
  the Astro Container API, the header's menus are popovers too, so a test finds the page's own
  popover by its class. And a test never builds a regular expression from a value: CodeQL flags it
  as incomplete escaping and fails the PR, as it did on #780. No change to the site itself.
