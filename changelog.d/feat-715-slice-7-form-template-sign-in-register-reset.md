### Changed

- Sign in, create account, reset password, verify property, the tenant invitation and contact now
  share the redesign's form layout (#722): one card holding the form, with a warm panel beside it
  on a wide screen and one column on a phone, the card first. Sign in and create account have a
  switch between the two at the top of the card, and create account and verify property show
  where you are in four steps: Account, Your lot, Code and Done.
- "Welcome back" says what signing in opens, and "You're all set" what verifying opened: homeowner
  documents always, and your lot's records, proxies and online ballots only where those pages
  exist. After verifying, the button goes to your lot records where they are shown, otherwise to
  the document library. The panel's renter line, pointing a renter at the owner, shows only where
  the tenants page exists.
- The code step adds that codes expire after 10 minutes, and still never says where a code went.
  The verify form's address field is now "Street address", and the Google button reads "Continue
  with Google" on both sign in and create account.
- The forms are now in the page as it first loads, so they show before the page's scripts run.
  Sending one still needs JavaScript: without it, a notice above the form says so, and a submit
  stays on the page, keeping a reset link's token or an invitation and putting nothing typed into
  the address bar.
- All six pages now pass the `pages` check with no known accessibility findings. The check scans
  the reset page with a reset link's token and the tenant invitation with a live invitation, as a
  visitor and signed in, rather than their broken-link notices.
