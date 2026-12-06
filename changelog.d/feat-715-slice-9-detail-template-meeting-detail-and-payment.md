### Changed

- A meeting's page and a payment's page now share the redesign's detail layout (#724): a band with
  links back to the list, the title and a lead, the record in the main column, and a Details card
  beside it on a wide screen, below it on a phone.
- A meeting's record is in three sections, Summary, Documents and Motions. Without JavaScript they
  stack under links that jump to each; with it they are tabs, moved between with the arrow keys.
  Documents links the minutes, each motion carries an outcome badge, and a section with nothing in
  it says so. The band says the minutes are approved, and the Details card lists the date, time,
  place, type of meeting, minutes and attendance. Tallies, roll calls and the attendance line read
  as before.
- A payment's page is titled "Your payment", with the Lot's address as its lead. Its Details card
  lists the amount, the date it started and its reference, and the receipt opens with a status
  badge coloured by the payment's state. Who can open the page, what it reads and its caching are
  unchanged.
- The header band on the long-text, list and detail pages is now one shared component, styled as
  before.
- The payment page passes the `pages` check with no known accessibility findings: "Back to your lot
  records" is now a full-size button.
