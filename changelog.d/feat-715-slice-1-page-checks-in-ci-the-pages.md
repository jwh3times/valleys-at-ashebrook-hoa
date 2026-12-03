### Added

- A `pages` CI job, also run locally as `npm run test:pages`, holds every page to the redesign's
  quality bar before any page changes. It runs the built Worker under local `wrangler dev` on a
  freshly seeded local database, with no remote bindings, and scans each page, in default settings
  and again with the official-mode and live-voting flags on, for:
  - WCAG 2.2 AA problems that axe finds, in day and in dusk;
  - touch targets under 44 px;
  - animation still running under reduced motion;
  - sideways scrolling at 320 px wide;
  - main content missing with JavaScript turned off.

  Today's 83 findings are recorded in a known-violations list that may only shrink, and any new
  finding fails the job. Screenshots of the pages a change touches, at desktop and phone widths in
  day and dusk, are kept for 90 days for review. Nothing on the site itself changes.
