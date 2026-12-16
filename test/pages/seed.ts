// The `pages` harness seed (#716). It writes synthetic roster rows (people, a
// Lot, an Ownership, Person Links, a `board` Access Grant on a Board Term),
// Better Auth user and credential rows, and a few records behind the dynamic
// routes into the harness's own local D1. Nothing here ships in the Worker:
// callers then sign in through the real `/api/auth/sign-in/email` endpoint,
// and their access is derived from the roster as in production. (Better Auth
// keeps sessions in KV here, not in the D1 `sessions` table, which is why the
// seed writes a credential and the harness signs in, rather than forging a
// session row.)

import { SEED } from './seed-ids.ts';
import type { Pass } from './routes.ts';

/** A fixed instant for every timestamp, so a seeded page renders the same. */
const AT = Date.parse('2026-06-01T12:00:00Z');
/**
 * The same instant in seconds, for the tables Drizzle maps with `mode: 'timestamp'`
 * (lots, documents, meetings, resolutions, elections, candidates, settings).
 * The roster, auth, payment, violation and ledger tables store milliseconds.
 */
const AT_SECONDS = AT / 1000;

const q = (v: string | number | null): string =>
  v === null
    ? 'NULL'
    : typeof v === 'number'
      ? String(v)
      : `'${v.replace(/'/g, "''")}'`;

function insert(table: string, row: Record<string, string | number | null>) {
  const cols = Object.keys(row);
  return `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols
    .map((c) => q(row[c] ?? null))
    .join(', ')});`;
}

function person(id: string, name: string): string[] {
  return [
    insert('parties', { id, kind: 'person', created_at: AT, updated_at: AT }),
    insert('people', {
      party_id: id,
      party_kind: 'person',
      full_name: name,
      name_normalized: name.toLowerCase(),
      updated_at: AT,
    }),
  ];
}

/** A Better Auth account with a verified email and a password credential. */
function account(
  who: { accountId: string; personId: string; email: string; name: string },
  passwordHash: string,
): string[] {
  return [
    insert('users', {
      id: who.accountId,
      name: who.name,
      email: who.email,
      email_verified: 1,
      role: null,
      created_at: AT,
      updated_at: AT,
    }),
    insert('accounts', {
      id: `${who.accountId}-credential`,
      account_id: who.accountId,
      provider_id: 'credential',
      user_id: who.accountId,
      password: passwordHash,
      created_at: AT,
      updated_at: AT,
    }),
    insert('person_verifications', {
      id: `${who.accountId}-ver`,
      account_id: who.accountId,
      person_id: who.personId,
      method: 'manual',
      approver_account_id: who.accountId,
      reason: 'manual_board_decision',
      verified_at: AT,
    }),
    insert('person_links', {
      id: `${who.accountId}-link`,
      account_id: who.accountId,
      person_id: who.personId,
      verification_id: `${who.accountId}-ver`,
      started_at: AT,
    }),
  ];
}

const FLAGS_ON_SETTINGS = {
  officialMode: true,
  liveVotingEnabled: true,
  lotRecordsEnabled: true,
  tenantAccessEnabled: true,
  // #700 scans home in photo mode with a seeded synthetic photo (#742). This
  // pass carries it, so the default pass keeps the seasonal hero; the copies
  // are written to local R2 by scripts/test-pages.ts.
  heroPhotoMode: true,
  heroPhoto: SEED.heroPhoto,
};

/**
 * The seed's SQL for one pass. `passwordHash` is `SEED.password` hashed by
 * Better Auth's own `hashPassword`, so the real sign-in endpoint accepts it.
 * `invitationTokenHash` is `SEED.invitationToken` hashed with the pass's
 * `BETTER_AUTH_SECRET`, as the app stores an invitation's token.
 */
export function seedSql(
  pass: Pass,
  passwordHash: string,
  invitationTokenHash: string,
): string {
  const { homeowner, board } = SEED;
  const s: string[] = [];

  // The roster: a verified homeowner owning one Lot, and a board admin with no
  // Lot, whose `board` Access Grant rests on a current Board Term.
  s.push(
    insert('lots', {
      id: SEED.lotId,
      address: SEED.lotAddress,
      address_normalized: SEED.lotAddress.toLowerCase(),
      // The voting pages name a lot "Lot 12 · <address>" (#726).
      plat_lot_number: SEED.lotPlatNumber,
      status: 'active',
      vote_weight: 1,
      created_at: AT_SECONDS,
      updated_at: AT_SECONDS,
    }),
    ...person(homeowner.personId, homeowner.name),
    ...person(board.personId, board.name),
    insert('ownerships', {
      id: `${homeowner.personId}-own`,
      owner_party_id: homeowner.personId,
      lot_id: SEED.lotId,
      start_day: null,
      created_at: AT,
      updated_at: AT,
    }),
    ...account(homeowner, passwordHash),
    ...account(board, passwordHash),
    insert('board_terms', {
      id: `${board.accountId}-term`,
      person_id: board.personId,
      qualifying_lot_id: null,
      start_day: '2026-01-01',
      scheduled_end_day: '2099-12-31',
      created_at: AT,
      updated_at: AT,
    }),
    insert('access_grants', {
      id: `${board.accountId}-board`,
      account_id: board.accountId,
      grant_type: 'board',
      qualifying_board_term_id: `${board.accountId}-term`,
      started_at: AT,
    }),
  );

  // The Roster panel's scan (#751): an organization-owned Lot with its
  // representative, contact methods and an earlier owner, and an ownerless
  // Lot. None of them holds an account, so no caller's access changes.
  {
    const r = SEED.rosterOrgLot;
    s.push(
      insert('lots', {
        id: r.lotId,
        address: r.address,
        address_normalized: r.address.toLowerCase(),
        plat_lot_number: r.platNumber,
        status: 'active',
        vote_weight: 1,
        created_at: AT_SECONDS,
        updated_at: AT_SECONDS,
      }),
      insert('lots', {
        id: SEED.rosterOwnerlessLot.lotId,
        address: SEED.rosterOwnerlessLot.address,
        address_normalized: SEED.rosterOwnerlessLot.address.toLowerCase(),
        status: 'active',
        vote_weight: 1,
        created_at: AT_SECONDS,
        updated_at: AT_SECONDS,
      }),
      insert('parties', {
        id: r.orgId,
        kind: 'organization',
        created_at: AT,
        updated_at: AT,
      }),
      insert('organizations', {
        party_id: r.orgId,
        party_kind: 'organization',
        legal_name: r.orgName,
        name_normalized: r.orgName.toLowerCase(),
        updated_at: AT,
      }),
      ...person(r.repPersonId, r.repName),
      insert('ownerships', {
        id: `${r.repPersonId}-own-earlier`,
        owner_party_id: r.repPersonId,
        lot_id: r.lotId,
        start_day: '2015-08-03',
        end_day: '2021-02-02',
        created_at: AT,
        updated_at: AT,
      }),
      insert('ownerships', {
        id: `${r.orgId}-own`,
        owner_party_id: r.orgId,
        lot_id: r.lotId,
        start_day: '2021-02-02',
        created_at: AT,
        updated_at: AT,
      }),
      insert('representations', {
        id: `${r.orgId}-rep`,
        representative_person_id: r.repPersonId,
        organization_party_id: r.orgId,
        scope_kind: 'organization',
        start_day: '2021-02-02',
        created_at: AT,
        updated_at: AT,
      }),
      insert('contact_methods', {
        id: `${r.orgId}-email`,
        party_id: r.orgId,
        party_kind: 'organization',
        channel: 'email',
        value: r.email,
        value_normalized: r.email,
        is_preferred: 1,
        start_day: '2021-02-02',
        created_at: AT,
        updated_at: AT,
      }),
      insert('contact_methods', {
        id: `${r.orgId}-sms`,
        party_id: r.orgId,
        party_kind: 'organization',
        channel: 'sms',
        value: r.phone,
        value_normalized: r.phone,
        is_preferred: 0,
        start_day: '2024-01-04',
        created_at: AT,
        updated_at: AT,
      }),
    );
  }

  // Content behind the list pages, one row per tier the scans compare.
  s.push(
    insert('announcements', {
      id: 'pages-ann-public',
      title: SEED.announcementPublicTitle,
      body: 'The pool opens at 10 a.m. Bring a towel and a friend.',
      publish_on: '2026-05-20',
      pinned: 1,
      visibility: 'public',
      category: 'community',
    }),
    insert('announcements', {
      id: 'pages-ann-meetings',
      title: SEED.announcementMeetingsTitle,
      body: 'Same room and time; the agenda is in the document library.',
      publish_on: '2026-05-19',
      pinned: 0,
      visibility: 'public',
      category: 'meetings',
    }),
    insert('announcements', {
      id: 'pages-ann-homeowner',
      title: SEED.announcementHomeownerTitle,
      body: 'The draft budget is in the document library for comment.',
      publish_on: '2026-05-18',
      pinned: 0,
      visibility: 'homeowner',
      category: 'general',
    }),
    insert('announcements', {
      id: 'pages-ann-draft',
      title: SEED.announcementDraftTitle,
      body: null,
      publish_on: null,
      pinned: 0,
      visibility: null,
      category: null,
    }),
    insert('announcements', {
      id: 'pages-ann-scheduled',
      title: SEED.announcementScheduledTitle,
      body: 'Judging is the week before the holidays.',
      // Far enough ahead that it stays Scheduled whenever the check runs.
      publish_on: '2099-12-05',
      pinned: 0,
      visibility: 'public',
      category: 'community',
    }),
    insert('documents', {
      id: 'pages-doc-public',
      title: SEED.documentPublicTitle,
      category: 'Policies',
      visibility: 'public',
      r2_key: 'docs/pages-doc-public.pdf',
      filename: 'community-guidelines-sample.pdf',
      size_bytes: 1024,
      content_type: 'application/pdf',
      uploaded_at: AT_SECONDS,
      updated_at: AT_SECONDS,
    }),
    insert('documents', {
      id: 'pages-doc-homeowner',
      title: SEED.documentHomeownerTitle,
      category: 'Forms',
      visibility: 'homeowner',
      r2_key: 'docs/pages-doc-homeowner.pdf',
      filename: 'directory-notes-sample.pdf',
      size_bytes: 2048,
      content_type: 'application/pdf',
      uploaded_at: AT_SECONDS,
      updated_at: AT_SECONDS,
    }),
    ...[SEED.duplicateTitle, SEED.duplicateCopyTitle].map((title, i) =>
      insert('documents', {
        id: `pages-doc-duplicate-${i + 1}`,
        title,
        category: 'Policies',
        visibility: 'board',
        r2_key: `docs/pages-doc-duplicate-${i + 1}.pdf`,
        filename: i === 0 ? 'pool-rules-scan.pdf' : 'pool-rules-scan(1).pdf',
        size_bytes: 4096,
        content_type: 'application/pdf',
        // Already hashed, so Duplicates groups them without reading R2.
        content_hash: '5'.repeat(64),
        uploaded_at: AT_SECONDS,
        updated_at: AT_SECONDS,
      }),
    ),
    insert('meetings', {
      id: SEED.meetingId,
      body: 'member',
      kind: 'annual',
      date: '2026-03-10',
      start_time: '19:00',
      location: 'Community clubhouse',
      title: SEED.meetingTitle,
      summary_md:
        'The members heard the annual report and elected two directors.',
      // The agenda (#730) is scanned as the notice's numbered list.
      agenda: ['Call to order', 'Annual report', 'Election of directors'].join(
        '\n',
      ),
      status: 'approved',
      visibility: 'public',
      approved_at: AT_SECONDS,
      approved_by: board.accountId,
      created_by: board.accountId,
      created_at: AT_SECONDS,
      updated_at: AT_SECONDS,
    }),
    // The Minutes attachment (#731), and the motions below, fill the record's
    // Documents and Motions sections, so they are scanned too and the page is
    // tall enough for its in-page links to have somewhere to jump.
    insert('meeting_documents', {
      meeting_id: SEED.meetingId,
      document_id: 'pages-doc-public',
      role: 'minutes',
      position: 0,
    }),
    ...[
      ['Adopt the annual budget', 'passed'],
      ['Repave the clubhouse lot this summer', 'tabled'],
      ['Extend pool hours on weekends', 'failed'],
    ].map(([text, outcome], i) =>
      insert('motions', {
        id: `pages-motion-${i + 1}`,
        meeting_id: SEED.meetingId,
        sequence: i + 1,
        text,
        outcome,
        created_by: board.accountId,
        created_at: AT_SECONDS,
        updated_at: AT_SECONDS,
      }),
    ),
    insert('resolutions', {
      id: 'pages-resolution-1',
      number: '2026-01',
      title: SEED.resolutionTitle,
      body_md: 'Quiet hours run from 10 p.m. to 7 a.m. every day.',
      effective_date: '2026-02-01',
      status: 'in_force',
      visibility: 'public',
      created_by: board.accountId,
      created_at: AT_SECONDS,
      updated_at: AT_SECONDS,
    }),
    insert('elections', {
      id: 'pages-election-recorded',
      title: SEED.electionRecordedTitle,
      seats: 2,
      election_date: '2026-03-10',
      source: 'recorded',
      status: 'certified',
      visibility: 'public',
      certified_at: AT_SECONDS,
      certified_by: board.accountId,
      created_by: board.accountId,
      created_at: AT_SECONDS,
      updated_at: AT_SECONDS,
    }),
    insert('candidates', {
      id: 'pages-candidate-1',
      election_id: 'pages-election-recorded',
      full_name: 'Jordan Exampleton',
      // Scans the Elections page's "Read statement" disclosure (#726).
      statement_md: 'I will keep the reserve fund healthy.',
      sequence: 0,
      votes: 41,
      won: 1,
      withdrawn: 0,
      created_at: AT_SECONDS,
    }),
    insert('candidates', {
      id: 'pages-candidate-2',
      election_id: 'pages-election-recorded',
      full_name: 'Casey Placeholder',
      sequence: 1,
      votes: 37,
      won: 1,
      withdrawn: 0,
      created_at: AT_SECONDS,
    }),
  );

  // The governance and access panels' rows (#752), in the default pass only,
  // where nothing else reads them: a paper proxy for the homeowner's Lot at
  // the seeded member meeting, and the President's office on the board
  // admin's Board Term.
  if (pass === 'default') {
    s.push(
      insert('proxies', {
        id: 'pages-proxy-1',
        property_id: SEED.lotId,
        grantor_person_id: homeowner.personId,
        holder_name: SEED.proxyHolderName,
        meeting_id: SEED.meetingId,
        created_by: board.accountId,
        created_at: AT_SECONDS,
        updated_at: AT_SECONDS,
      }),
      insert('board_office_assignments', {
        id: 'pages-office-1',
        board_term_id: `${board.accountId}-term`,
        person_id: board.personId,
        office: 'president',
        start_day: '2026-01-01',
        created_at: AT,
        updated_at: AT,
      }),
    );
  }

  if (pass === 'flags') {
    s.push(
      insert('settings', {
        key: 'site',
        value: JSON.stringify(FLAGS_ON_SETTINGS),
        updated_at: AT_SECONDS,
      }),
      // An open conducted election the homeowner's Lot is eligible for.
      insert('elections', {
        id: 'pages-election-open',
        title: SEED.electionOpenTitle,
        seats: 1,
        election_date: '2026-12-15',
        source: 'conducted',
        status: 'open',
        visibility: 'homeowner',
        created_by: board.accountId,
        created_at: AT_SECONDS,
        updated_at: AT_SECONDS,
      }),
      insert('candidates', {
        id: 'pages-candidate-open-1',
        election_id: 'pages-election-open',
        full_name: 'Morgan Sampleby',
        statement_md: 'I will keep the common areas tidy.',
        sequence: 0,
        won: 0,
        withdrawn: 0,
        created_at: AT_SECONDS,
      }),
      insert('candidates', {
        id: 'pages-candidate-open-2',
        election_id: 'pages-election-open',
        full_name: 'Riley Mockford',
        sequence: 1,
        won: 0,
        withdrawn: 0,
        created_at: AT_SECONDS,
      }),
      insert('election_eligibility', {
        election_id: 'pages-election-open',
        property_id: SEED.lotId,
        weight: 1,
      }),
      // Lot Records: a charge, a violation, and a settled online payment.
      insert('dues_ledger_entries', {
        id: 'pages-ledger-charge-1',
        lot_id: SEED.lotId,
        kind: 'charge',
        amount_cents: 30000,
        effective_day: '2026-01-15',
        description: SEED.ledgerChargeDescription,
        category: 'assessment',
        source: 'board',
        recorded_by: board.accountId,
        recorded_at: AT,
        operation_key: 'pages-ledger-charge-1',
      }),
      insert('lot_violations', {
        id: 'pages-violation-1',
        lot_id: SEED.lotId,
        category: 'landscaping',
        effective_day: '2026-04-02',
        summary: 'Hedge along the sidewalk needs trimming.',
        status: 'open',
        created_by: board.accountId,
        created_at: AT,
      }),
      insert('payments', {
        id: SEED.paymentId,
        lot_id: SEED.lotId,
        amount_cents: 30000,
        initiated_by_person_id: homeowner.personId,
        origin: 'checkout',
        provider: 'stripe',
        provider_payment_ref: 'pages_ref_1',
        status: 'succeeded',
        ledger_state: 'none',
        created_at: AT,
        updated_at: AT,
      }),
      // An open exception on it, so the admin Payments panel is scanned with
      // both of its tables (#753).
      insert('payment_exceptions', {
        id: 'pages-payment-exception-1',
        payment_id: SEED.paymentId,
        reason: 'possible_duplicate',
        opened_at: AT,
      }),
      // A renter on a second Lot, with a live invitation to claim it. The
      // Tenancy runs to 2099 so it stays current whenever the run is.
      insert('lots', {
        id: SEED.rentedLot.lotId,
        address: SEED.rentedLot.address,
        address_normalized: SEED.rentedLot.address.toLowerCase(),
        status: 'active',
        vote_weight: 1,
        created_at: AT_SECONDS,
        updated_at: AT_SECONDS,
      }),
      ...person(SEED.rentedLot.ownerPersonId, SEED.rentedLot.ownerName),
      insert('ownerships', {
        id: `${SEED.rentedLot.ownerPersonId}-own`,
        owner_party_id: SEED.rentedLot.ownerPersonId,
        lot_id: SEED.rentedLot.lotId,
        start_day: null,
        created_at: AT,
        updated_at: AT,
      }),
      // The neighbour returned a paper ballot and the homeowner did not, so
      // the homeowner's receipt on /elections says so, with its Contact page
      // link (#726). The default pass has no ballot, so it scans the
      // "register not entered yet" line instead.
      insert('ballots', {
        id: 'pages-ballot-neighbour',
        election_id: 'pages-election-recorded',
        property_id: SEED.rentedLot.lotId,
        weight: 1,
        recorded_at: AT_SECONDS,
      }),
      // A member motion open to a vote, so /vote scans a motion ballot too.
      insert('meetings', {
        id: SEED.voteMeeting.id,
        body: 'member',
        kind: 'special',
        date: '2026-12-20',
        title: SEED.voteMeeting.title,
        status: 'draft',
        visibility: 'homeowner',
        created_by: board.accountId,
        created_at: AT_SECONDS,
        updated_at: AT_SECONDS,
      }),
      insert('motions', {
        id: 'pages-motion-open',
        meeting_id: SEED.voteMeeting.id,
        sequence: 1,
        text: SEED.voteMeeting.motionText,
        voting_state: 'open',
        outcome: 'passed',
        created_by: board.accountId,
        created_at: AT_SECONDS,
        updated_at: AT_SECONDS,
      }),
      insert('motion_eligibility', {
        motion_id: 'pages-motion-open',
        property_id: SEED.lotId,
        weight: 1,
      }),
      ...person(SEED.tenant.personId, SEED.tenant.name),
      insert('contact_methods', {
        id: 'pages-contact-tenant',
        party_id: SEED.tenant.personId,
        party_kind: 'person',
        channel: 'email',
        value: SEED.tenant.email,
        value_normalized: SEED.tenant.email,
        created_at: AT,
        updated_at: AT,
      }),
      insert('tenancies', {
        id: SEED.tenancyId,
        tenant_person_id: SEED.tenant.personId,
        lot_id: SEED.rentedLot.lotId,
        basis_ownership_id: `${SEED.rentedLot.ownerPersonId}-own`,
        start_day: '2026-01-01',
        scheduled_end_day: '2099-01-01',
        invite_contact_method_id: 'pages-contact-tenant',
        created_at: AT,
        updated_at: AT,
      }),
      insert('tenancy_invitations', {
        id: 'pages-invitation-1',
        tenancy_id: SEED.tenancyId,
        contact_method_id: 'pages-contact-tenant',
        channel: 'email',
        token_hash: invitationTokenHash,
        expires_at: Date.parse('2099-01-01T00:00:00Z'),
        created_at: AT,
      }),
      // The homeowner's own Lot (#725): a Tenancy nobody has claimed, and an
      // open request, so `/tenants` is scanned with every row action.
      ...person(SEED.ownTenancy.personId, SEED.ownTenancy.name),
      insert('tenancies', {
        id: SEED.ownTenancy.tenancyId,
        tenant_person_id: SEED.ownTenancy.personId,
        lot_id: SEED.lotId,
        basis_ownership_id: `${homeowner.personId}-own`,
        start_day: '2026-01-01',
        scheduled_end_day: '2099-01-01',
        created_at: AT,
        updated_at: AT,
      }),
      insert('tenancy_requests', {
        id: SEED.ownRequest.id,
        lot_id: SEED.lotId,
        requested_by_account_id: homeowner.accountId,
        requested_by_person_id: homeowner.personId,
        basis_ownership_id: `${homeowner.personId}-own`,
        kind: 'new',
        tenant_name: SEED.ownRequest.tenantName,
        channel: 'email',
        contact_value: SEED.ownRequest.email,
        contact_normalized: SEED.ownRequest.email,
        scheduled_end_day: '2099-01-01',
        created_at: AT,
      }),
      // An open review flag and a saved report (#749), so the Review and
      // Reports panels are scanned with a card and a row, not only their
      // empty states, which the default pass scans. The flag's source event
      // is opened by an ownership's end, as a transfer opens one.
      insert('audit_events', {
        id: 'pages-event-ownership-ended',
        family: 'roster_change',
        event_kind: 'ownership_ended',
        correlation_id: 'pages-correlation-review',
        correlation_sequence: 0,
        actor_kind: 'account',
        actor_account_id: board.accountId,
        operation_key: 'pages-operation-review',
        recorded_at: AT,
      }),
      insert('roster_changes', {
        event_id: 'pages-event-ownership-ended',
        effective_day: null,
        effective_day_basis: 'not_applicable',
        reason_code: 'ownership_transfer',
        evidence_kind: 'operator_observation',
      }),
      insert('audit_events', {
        id: 'pages-event-review-opened',
        family: 'review',
        event_kind: 'review_flag_opened',
        correlation_id: 'pages-correlation-review',
        correlation_sequence: 1,
        causing_event_id: 'pages-event-ownership-ended',
        actor_kind: 'automatic',
        automatic_cause: 'ownership_ended',
        recorded_at: AT,
      }),
      insert('review_events', {
        event_id: 'pages-event-review-opened',
        review_flag_id: SEED.reviewFlagId,
        resolution_code: null,
      }),
      insert('review_flags', {
        id: SEED.reviewFlagId,
        category: 'vote_reset_on_transfer',
        source_event_id: 'pages-event-review-opened',
        status: 'open',
        opened_at: AT,
      }),
      insert('reports', {
        id: 'pages-report-1',
        topic: SEED.reportTopic,
        template_key: null,
        content_md: 'A sample report with no sources.',
        sources_json: '[]',
        created_at: AT_SECONDS,
        created_by: board.accountId,
      }),
      // System Administration Access for the board admin (#749), so the
      // Compliance panel is scanned whole, its redaction form and sections,
      // rather than as its capability card, which the default pass scans.
      // No flags-pass route is scanned as the board admin, so nothing else
      // sees the grant.
      insert('access_grants', {
        id: `${board.accountId}-system-admin`,
        account_id: board.accountId,
        grant_type: 'system_admin',
        started_at: AT,
      }),
    );
  }

  return s.join('\n') + '\n';
}
