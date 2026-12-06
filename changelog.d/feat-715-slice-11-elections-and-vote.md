### Changed

- Elections now follows the redesign (#726). A band opens the page with a note on what the record
  shows, and each election is a card, linkable at `#e-<id>`, with a Certified or Closed badge and
  its date, seats and kind of ballot on one line. Each candidate shows their votes as a bar beside
  an Elected or Withdrawn badge, and their statement opens from "Read statement", with or without
  JavaScript. Turnout shows lots that voted and vote weight cast as bars.
- A homeowner's paper-ballot line on Elections now names the lot by its plat number and address
  ("Lot 12 · …"), and a missing ballot points to the Contact page.
- Vote now follows the redesign: a "Member voting" band, one card for each open election or member
  motion, and one ballot for each lot, headed by its plat number and address and whether it is cast
  yet. The whole row of each choice is the button, the review step reads "This is final" with a
  "Change choices" button, and each Review button names its lot to a screen reader. A cast
  election ballot says results appear on Elections after voting closes. Who can vote, what a ballot
  records and what the page reveals are unchanged.
- Vote's empty states each offer one next step: sign in, verify your property, or see past
  elections when nothing is open. Vote passes the `pages` check with no known accessibility
  findings.
