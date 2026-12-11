### Added

- A "Voting is open" callout on the home page and at the top of `/elections` (#741). It shows to a
  verified owner while an open election or member motion still has one of their Lots uncast, and
  links to their ballot on `/vote`: "Voting is open: 2027 board election" for one election, "a
  motion from the Nov 11 member meeting" for one motion, and a count ("an election and a motion")
  with "Go to your ballots" for several. It goes once every Lot has voted. On a phone, home shows
  it under the hero, above "Next up"; on a wider screen, under the quick links. It shows only while
  the site is in official mode with live voting on, and if the voting read fails the page loads
  without it. A page that showed it, or checked for it, is never cached.
