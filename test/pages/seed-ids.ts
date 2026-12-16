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

  /**
   * The hero photo (#742), seeded in the flags-on pass only, with photo mode
   * on: its copies are `test/pages/fixtures/hero-photo.*`, a drawn scene of
   * plain shapes, not a photograph.
   */
  heroPhoto: {
    id: '7d1e4c2b-8a3f-4b6e-9c5d-0f2a1b3c4d5e',
    alt: 'A drawn entrance sign between two oaks (sample)',
    credit: 'Sample Photographer',
  },

  lotId: 'pages-lot-1',
  lotAddress: '101 Synthetic Oak Lane',
  /** The homeowner's Lot on the plat, so the voting pages name "Lot 12". */
  lotPlatNumber: '12',

  /**
   * The Roster panel's scan (#751): a Lot owned by an organization, with a
   * representative, two contact methods (one preferred) and an earlier owner,
   * so the By lot view shows every part of an owner's card and the earlier
   * ownerships table; and a Lot with no owner, so the ownerless advisory
   * shows. Nobody here has an account.
   */
  rosterOrgLot: {
    lotId: 'pages-lot-3',
    address: '103 Synthetic Oak Lane',
    platNumber: '14',
    label: '103 Synthetic Oak Lane - Lot 14',
    orgId: 'pages-org-1',
    orgName: 'Synthetic Holdings LLC (sample)',
    repPersonId: 'pages-person-rep',
    repName: 'Morgan Exampleton',
    email: 'office@holdings.example.test',
    phone: '+15555550142',
  },
  rosterOwnerlessLot: {
    lotId: 'pages-lot-4',
    address: '104 Synthetic Oak Lane',
  },

  announcementPublicTitle: 'Pool opens for the season on Saturday',
  announcementHomeownerTitle: 'Draft budget ready for homeowner comment',
  /** A second public category, so home's tabs have something to swap (#728). */
  announcementMeetingsTitle: 'Board meeting moves to Thursday',
  /**
   * A Draft with every blank a draft may keep, and a Scheduled post, so the
   * admin table shows all three status badges and its blank cells (#748).
   * Neither reaches a reader's page.
   */
  announcementDraftTitle: 'Spring yard sale sign-up',
  announcementScheduledTitle: 'Holiday lights contest',
  /**
   * Seeded in the default pass only, so the governance and access panels
   * (#752) are scanned with rows: a paper proxy for the homeowner's Lot at
   * the seeded meeting, and the board admin's Board Term holding the
   * President's office.
   */
  proxyHolderName: 'Morgan Standin',
  documentPublicTitle: 'Community Guidelines (sample)',
  documentHomeownerTitle: 'Homeowner Directory Notes (sample)',
  /**
   * Two board-tier copies of one file, sharing a content hash, so admin
   * Duplicates shows an identical group as its table (#754). Board tier, so
   * no reader's page lists them.
   */
  duplicateTitle: 'Pool Rules (sample scan)',
  duplicateCopyTitle: 'Pool Rules (sample scan, copy)',

  meetingId: 'pages-meeting-1',
  meetingTitle: 'Annual Meeting of the Members (sample)',
  resolutionTitle: 'Quiet Hours Resolution (sample)',

  electionRecordedTitle: 'Board Election (sample, recorded)',
  /** Seeded in the flags-on pass only, open for the homeowner's Lot. */
  electionOpenTitle: 'Board Election (sample, open)',
  /**
   * Seeded in the flags-on pass only: an upcoming member meeting with one
   * motion open to a vote, eligible for the homeowner's Lot (#726).
   */
  voteMeeting: {
    id: 'pages-meeting-vote',
    title: 'Special Meeting of the Members (sample)',
    motionText: 'That the association repaint the clubhouse.',
  },

  ledgerChargeDescription: 'Annual assessment (sample)',
  paymentId: 'pages-payment-1',

  /**
   * Seeded in the flags-on pass only: a renter on a second Lot, and a live
   * invitation for them to claim, so `/tenant-invite` is scanned with its
   * buttons rather than as a broken link (#722). The token is invitation
   * shaped (43 base64url characters) and opens nothing outside the harness;
   * the runner hashes it with each run's own secret.
   */
  rentedLot: {
    lotId: 'pages-lot-2',
    address: '102 Synthetic Oak Lane',
    ownerPersonId: 'pages-person-owner-2',
    ownerName: 'Casey Fabricant',
  },
  tenant: {
    personId: 'pages-person-tenant',
    name: 'Jordan Placeholder',
    email: 'tenant@pages.example.test',
  },
  tenancyId: 'pages-tenancy-1',
  invitationToken: 'pages-harness-tenancy-invitation-token-0001',

  /**
   * Seeded in the flags-on pass only, on the homeowner's own Lot (#725), so
   * `/tenants` is scanned with its rows: a Tenancy not yet claimed, which
   * shows Renew, Re-invite and End, and an open request, which shows
   * Withdraw.
   */
  ownTenancy: {
    tenancyId: 'pages-tenancy-own',
    personId: 'pages-person-renter-own',
    name: 'Quinn Mockridge',
  },
  ownRequest: {
    id: 'pages-tenancy-request-own',
    tenantName: 'Sasha Sampleton',
    email: 'applicant@pages.example.test',
  },

  /**
   * Seeded in the flags-on pass only (#749): an open review flag and a saved
   * report, so the Review and Reports panels are scanned with a card and a
   * row. The default pass scans their empty states.
   */
  reviewFlagId: 'pages-review-flag-1',
  reportTopic: 'Rentals and leasing (sample)',
} as const;
