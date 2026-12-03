// Ids, titles and sign-in details the `pages` harness seed writes and the
// route list points at. Every value is synthetic: the names and the street are
// invented, the email addresses sit under the reserved `.test` domain, and the
// password signs in only to a local database the harness builds and discards.

export const SEED = {
  homeowner: {
    accountId: 'pages-account-homeowner',
    personId: 'pages-person-homeowner',
    email: 'homeowner@pages.example.test',
    name: 'Robin Testwell',
  },
  board: {
    accountId: 'pages-account-board',
    personId: 'pages-person-board',
    email: 'board@pages.example.test',
    name: 'Avery Samplefield',
  },
  /** One password for both seeded accounts. It exists only in local D1. */
  password: 'pages-harness-password',

  lotId: 'pages-lot-1',
  lotAddress: '101 Synthetic Oak Lane',

  announcementPublicTitle: 'Pool opens for the season on Saturday',
  announcementHomeownerTitle: 'Draft budget ready for homeowner comment',
  documentPublicTitle: 'Community Guidelines (sample)',
  documentHomeownerTitle: 'Homeowner Directory Notes (sample)',

  meetingId: 'pages-meeting-1',
  meetingTitle: 'Annual Meeting of the Members (sample)',
  resolutionTitle: 'Quiet Hours Resolution (sample)',

  electionRecordedTitle: 'Board Election (sample, recorded)',
  /** Seeded in the flags-on pass only, open for the homeowner's Lot. */
  electionOpenTitle: 'Board Election (sample, open)',

  ledgerChargeDescription: 'Annual assessment (sample)',
  paymentId: 'pages-payment-1',
} as const;
