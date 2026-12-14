### Added

- **Review, Reports and Compliance work without JavaScript** (#747): each admin panel's first view
  is read and rendered on the server, so with JavaScript off the panel shows the review flag queue,
  the saved-report history or the Compliance record instead of a "needs JavaScript" notice. With
  JavaScript on, the panel opens already loaded rather than showing "Loading…" first. Writing still
  needs JavaScript, and every other admin panel still says so.
  - Compliance shows its record only to a caller holding all three of its capabilities, and
    otherwise the same "Requires System Administrator access" card as before. A part the caller may
    not read is never read.

### Changed

- Dates and times in the Review, Reports and Compliance panels are shown on the association's
  clock (Eastern time) wherever the board member is, so a report's date in the list and in the
  report itself always agree.
