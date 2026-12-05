### Changed

- Announcements, resolutions and meetings now share the redesign's list layout (#723): a band with
  a link home, the title and a lead, then a line counting what the list holds and the list in one
  card. A meeting row opens its page; announcements and resolutions read in full.
- Each announcement and each resolution has its own link: `/announcements#a-<id>` and
  `/resolutions#r-<number>` land on it and mark it. A resolution that is superseded or repealed is
  found at `/resolutions?status=all#r-<number>`.
- On resolutions, "In force" and "All, with superseded and repealed" are filters beside the list,
  the current one marked. On a phone they move into a Filters sheet that opens from a button and
  works without JavaScript.
- Announcements and resolutions that only homeowners or the board can read are marked
  "Homeowners" or "Board".
- The meetings and resolutions pages are titled "Meetings" and "Resolutions", without "Residents
  Association", with new leads: "Meetings the board has recorded, newest first." and "Decisions
  the board has adopted, in force by default."
- All three pages pass the `pages` check with no known accessibility findings; the resolutions
  filters, which were too small to tap, are now full-size targets.
