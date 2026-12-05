### Changed

- `docs/agents/verification.md` records how a React island looks in a page rendered through the
  Astro Container API: its props are not in the HTML, its default children are static HTML React
  never re-renders, and a named slot it does not render on the server appears as a
  `<template data-astro-template>`, which is where the verify page's tests read its success step.
  No change to the site itself.
