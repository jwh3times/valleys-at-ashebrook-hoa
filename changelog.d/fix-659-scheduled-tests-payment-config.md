### Fixed

- **The Workers test suite passes again on a machine whose `.dev.vars` holds a Stripe sandbox
  (#659).** Two tests that run the daily scheduled jobs failed there with
  `scheduled job failed: payments-reconcile`, because payment reconciliation read the keys
  `.dev.vars` supplies and tried to reach the provider. Both files now clear those keys before each
  test, as the #560 fix did, and start with sandbox keys set so CI, which has no `.dev.vars`,
  catches a test that forgets. The contract-migration test, which also runs the scheduled jobs, now
  clears them too instead of relying on its seeded write freeze to skip reconciliation. No change to
  the site itself.
