### Changed

- The member pages, Lot records, Account, Dues, Proxies and Tenants, now share the redesign's member
  dashboard layout (#725). A signed-in homeowner gets a "Your account" sidebar beside the page,
  listing each of those pages they can open and marking the one they are on. On a phone, the
  sidebar becomes a row of buttons above the page.
- Tables on these pages become stacked rows on a phone, each row headed by what it is about (the
  description, the tenant or the Lot), with its values labelled beneath and its buttons last.
- Lot records shows each Lot's dues balance as a large figure, amber while something is owed, with
  the Pay online form, the account history, online payments and compliance records in cards below.
  An owner of several Lots gets links at the top to each Lot's section. What the page shows, and to
  whom, is unchanged.
- Dues shows the annual assessment as a large figure, with the ways to pay listed in a card below.
- Account lists the sign-in methods in a table, and now shows them without JavaScript; an error
  from connecting Google is still shown above them.
- Each Revoke button on Proxies now names the proxy's occasion as well as its Lot, so two proxies
  on one Lot can be told apart by a screen reader. The renew button on Tenants is named for the
  tenancy it renews.
- Lot records, Account and Tenants pass the `pages` check with no known accessibility findings: the
  buttons on Tenants are full size, and the links in their text are underlined.
