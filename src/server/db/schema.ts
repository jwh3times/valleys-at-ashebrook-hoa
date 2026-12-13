import {
  sqliteTable,
  text,
  integer,
  index,
  uniqueIndex,
  foreignKey,
  check,
  primaryKey,
  type AnySQLiteColumn,
} from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';
// #248: the meeting, proxies, and elections records name WHO ACTED, and that
// identity is now the party roster's Person. This makes the two schema modules
// mutually dependent — roster-schema imports `lots`/`elections` from
// here — which is safe only because every `references()` is a thunk Drizzle
// calls after both modules have evaluated. Keep cross-module references lazy.
import { people } from './roster-schema';
// ADR 0024 (#291): the Lot Record vocabulary lives in the pure types module so
// these table definitions, the `src/server/lot-records/` module, and the admin
// UI all read one list. See its comment for why.
import {
  DUES_CHARGE_CATEGORIES,
  DUES_ENTRY_SOURCES,
  DUES_LEDGER_KINDS,
  DUES_PAYMENT_METHODS,
  LOT_RECORD_ACTIONS,
  LOT_RECORD_REASON_CODES,
  LOT_RECORD_TYPES,
  LOT_VIOLATION_CATEGORIES,
  LOT_VIOLATION_STATUSES,
  PAYMENT_EVENT_OUTCOMES,
  PAYMENT_EVENT_TYPES,
  PAYMENT_EVENT_VIAS,
  PAYMENT_EXCEPTION_REASONS,
  PAYMENT_LEDGER_STATES,
  PAYMENT_ORIGINS,
  PAYMENT_RESOLUTIONS,
  PAYMENT_STATUSES,
  ANNOUNCEMENT_CATEGORY_KEYS,
  MEETING_ATTACHMENT_ROLES,
} from '../../lib/types';
import { FAQ_SHOWN_WHEN } from '../../lib/faq';

// Re-export the Better-Auth-generated tables so one schema covers everything.
export * from './auth-schema';

export const lots = sqliteTable(
  'lots',
  {
    id: text('id').primaryKey(),
    // Recorded plat label; the opaque id remains the relationship key.
    platLotNumber: text('plat_lot_number'),
    address: text('address').notNull(),
    addressNormalized: text('address_normalized').notNull(),
    unit: text('unit'),
    status: text('status', { enum: ['active', 'inactive'] })
      .notNull()
      .default('active'),
    // Votes at member meetings are per property, and associations sometimes
    // weight them by lot size or ownership share. Always present, defaulting
    // to 1, so weighted and unweighted share one code path: every tally and
    // quorum check does SUM(weight), which equals COUNT(*) when all weights
    // are 1. Integer "shares" rather than a float — floating-point tallies
    // accumulate error; fractional shares are expressed by scaling the whole
    // scheme up.
    voteWeight: integer('vote_weight').notNull().default(1),
    // ADR 0022 Lot retirement (phase 1, unread until phase 2). A retired Lot
    // leaves live denominators prospectively and never changes frozen
    // eligibility snapshots. `retired_day` may be NULL while `retired_at` is
    // set, for accepted legacy rows only: `status = 'inactive'` carries no
    // date, and stamping the migration day would assert a retirement that did
    // not happen that day. `status` remains authoritative until phase 3.
    retiredDay: text('retired_day'),
    retiredAt: integer('retired_at', { mode: 'timestamp_ms' }),
    notes: text('notes'),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
  },
  // One home per normalized address: it's the OTP verification matching key, so
  // a duplicate would make findActivePropertyByAddress pick an arbitrary row.
  (t) => [
    uniqueIndex('properties_address_normalized_unq').on(t.addressNormalized),
    uniqueIndex('lots_plat_lot_number_unq').on(t.platLotNumber),
    check(
      'lots_plat_lot_number_shape',
      sql`plat_lot_number IS NULL OR (
    length(plat_lot_number) BETWEEN 1 AND 7
    AND substr(plat_lot_number, 1, 1) BETWEEN '1' AND '9'
    AND ((length(plat_lot_number) <= 6 AND plat_lot_number NOT GLOB '*[^0-9]*')
      OR (length(plat_lot_number) >= 2 AND substr(plat_lot_number, -1) GLOB '[A-Z]'
        AND substr(plat_lot_number, 1, length(plat_lot_number) - 1) NOT GLOB '*[^0-9]*'))
  )`,
    ),
  ],
);

// A meeting of one of the association's two deliberative bodies. `body` is the
// load-bearing column: it decides which voter model applies (board members cast
// roll-call votes; members vote one per property, PR 3). `kind` is descriptive
// and orthogonal — an annual *member* meeting and a special *board* meeting are
// both real combinations.
export const meetings = sqliteTable(
  'meetings',
  {
    id: text('id').primaryKey(),
    body: text('body', { enum: ['board', 'member'] }).notNull(),
    kind: text('kind', { enum: ['regular', 'special', 'annual'] }).notNull(),
    date: text('date').notNull(),
    startTime: text('start_time'),
    location: text('location'),
    title: text('title').notNull(),
    summaryMd: text('summary_md'),
    // The agenda (#730, ADR 0031): plain text, one item per line. Part of the
    // Meeting Notice, so it shows at the meeting's tier in every state, unlike
    // summaryMd, which is the Meeting Record and waits for approval.
    agenda: text('agenda'),
    // `document_id`, the one minutes link, is still in the table until a later
    // migration drops it, but nothing reads or writes it: Meeting Attachments
    // (`meetingDocuments`, migration 0051, #731) replaced it.
    // Declared for this meeting rather than computed: quorum rules vary by body
    // and by the association's own bylaws, so the number is entered, not derived.
    quorumRequired: integer('quorum_required'),
    // The Association Calendar entry this meeting is (#739, migration 0053):
    // Google's entry id as the cached copy carries it, or null. A soft link,
    // since Google owns the entry; one that is gone leaves the meeting showing
    // from its own date.
    calendarEntryId: text('calendar_entry_id'),
    status: text('status', { enum: ['draft', 'approved'] })
      .notNull()
      .default('draft'),
    visibility: text('visibility', { enum: ['public', 'homeowner', 'board'] })
      .notNull()
      .default('board'),
    approvedAt: integer('approved_at', { mode: 'timestamp' }),
    approvedBy: text('approved_by'),
    // Minutes are approved by a motion at the FOLLOWING meeting. Circular
    // reference with `motions` is fine — SQLite resolves FK targets at DML time,
    // not at CREATE TABLE time, and both tables land in this migration.
    approvedByMotionId: text('approved_by_motion_id').references(
      (): AnySQLiteColumn => motions.id,
      { onDelete: 'set null' },
    ),
    createdBy: text('created_by').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
  },
  // Public reads filter on status then order by date; the admin list filters by body.
  (t) => [
    index('meetings_status_date_idx').on(t.status, t.date),
    index('meetings_body_idx').on(t.body),
  ],
);

export const boardAttendance = sqliteTable(
  'board_attendance',
  {
    id: text('id').primaryKey(),
    meetingId: text('meeting_id')
      .notNull()
      .references(() => meetings.id, { onDelete: 'cascade' }),
    personId: text('person_id')
      .notNull()
      .references(() => people.partyId, { onDelete: 'restrict' }),
    present: integer('present', { mode: 'boolean' }).notNull(),
  },
  // One attendance row per person per meeting; also serves the per-meeting read.
  (t) => [
    uniqueIndex('board_attendance_meeting_person_unq').on(
      t.meetingId,
      t.personId,
    ),
  ],
);

export const motions = sqliteTable(
  'motions',
  {
    id: text('id').primaryKey(),
    meetingId: text('meeting_id')
      .notNull()
      .references((): AnySQLiteColumn => meetings.id, { onDelete: 'cascade' }),
    sequence: integer('sequence').notNull(),
    text: text('text').notNull(),
    // WHO MOVED AND SECONDED, for board and member motions alike. Until #248
    // these were two parallel pairs — one referencing `board_people`, one
    // referencing `owners` — disambiguated by the parent meeting's `body`.
    // The party roster has ONE Person concept, so two FKs to the same table
    // told apart only by a column on another table earned nothing; the owner
    // pair (never written; see phase 3b) is gone and these are it.
    moverPersonId: text('mover_person_id').references(() => people.partyId, {
      onDelete: 'restrict',
    }),
    secondPersonId: text('second_person_id').references(() => people.partyId, {
      onDelete: 'restrict',
    }),
    votingState: text('voting_state', {
      enum: ['none', 'open', 'closed'],
    })
      .notNull()
      .default('none'),
    votingRevision: integer('voting_revision').notNull().default(0),
    outcome: text('outcome', {
      enum: ['passed', 'failed', 'withdrawn', 'tabled'],
    }).notNull(),
    createdBy: text('created_by').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
  },
  // Motions are read per meeting in order; the unique constraint stops a partial
  // reorder from silently leaving two motions at the same position.
  (t) => [
    index('motions_meeting_id_idx').on(t.meetingId),
    uniqueIndex('motions_meeting_sequence_unq').on(t.meetingId, t.sequence),
  ],
);

export const motionEligibility = sqliteTable(
  'motion_eligibility',
  {
    motionId: text('motion_id')
      .notNull()
      .references(() => motions.id, { onDelete: 'cascade' }),
    propertyId: text('property_id')
      .notNull()
      .references(() => lots.id, { onDelete: 'restrict' }),
    weight: integer('weight').notNull(),
  },
  (t) => [
    uniqueIndex('motion_eligibility_parent_property_unq').on(
      t.motionId,
      t.propertyId,
    ),
    check('motion_eligibility_weight_nonnegative', sql`${t.weight} >= 0`),
  ],
);

export const boardVotes = sqliteTable(
  'board_votes',
  {
    id: text('id').primaryKey(),
    motionId: text('motion_id')
      .notNull()
      .references(() => motions.id, { onDelete: 'cascade' }),
    personId: text('person_id')
      .notNull()
      .references(() => people.partyId, { onDelete: 'restrict' }),
    choice: text('choice', {
      enum: ['yes', 'no', 'abstain', 'recused', 'absent'],
    }).notNull(),
  },
  // One vote per person per motion — re-recording a roll call must replace, not
  // accumulate. Also the leftmost prefix for the per-motion tally read.
  (t) => [
    uniqueIndex('board_votes_motion_person_unq').on(t.motionId, t.personId),
  ],
);

// Member-meeting attendance is per PROPERTY, not per person, because that is
// what quorum counts. `represented_by_person_id` records which roster Person
// actually showed up when known — a sign-in sheet does not always say.
export const memberAttendance = sqliteTable(
  'member_attendance',
  {
    id: text('id').primaryKey(),
    meetingId: text('meeting_id')
      .notNull()
      .references(() => meetings.id, { onDelete: 'cascade' }),
    propertyId: text('property_id')
      .notNull()
      .references(() => lots.id, { onDelete: 'restrict' }),
    present: integer('present', { mode: 'boolean' }).notNull(),
    // #248 part 2: WHO ACTED is the party roster's Person, not a legacy
    // `owners` row. SET NULL is retained deliberately — see the ballots and
    // proxies columns below for the same pairing.
    representedByPersonId: text('represented_by_person_id').references(
      () => people.partyId,
      { onDelete: 'set null' },
    ),
    // No ON DELETE action, and since #248 part 2 that is a DECISION rather
    // than an artifact. It began as one: the column was added by ALTER TABLE
    // in 0014, and drizzle-kit silently drops the action on an ALTER-added FK
    // (same trap as lots.vote_weight and board_terms.election_id).
    // Migration 0029 rebuilds this table and could have written any action, so
    // it re-declares NO ACTION on purpose — deleting a used proxy is refused
    // by the DELETE pre-check in /api/admin/proxies (ADR 0018, deletion IS the
    // revocation model), and NO ACTION's end-of-statement timing keeps a
    // meeting or election delete — which cascades into `proxies` and this
    // table alike — independent of which cascade SQLite runs first.
    proxyId: text('proxy_id').references(() => proxies.id),
  },
  // One row per property per meeting — re-recording attendance replaces
  // rather than accumulates.
  (t) => [
    uniqueIndex('member_attendance_meeting_property_unq').on(
      t.meetingId,
      t.propertyId,
    ),
    // The unique index above leads with `meeting_id`, so it cannot serve a
    // lookup that knows the LOT and not the meeting. The roster's
    // transfer-effects engine asks exactly that when a Lot changes hands
    // (#237); added by migration 0031.
    index('member_attendance_property_id_idx').on(t.propertyId),
  ],
);

export const memberVotes = sqliteTable(
  'member_votes',
  {
    id: text('id').primaryKey(),
    motionId: text('motion_id')
      .notNull()
      .references(() => motions.id, { onDelete: 'cascade' }),
    propertyId: text('property_id')
      .notNull()
      .references(() => lots.id, { onDelete: 'restrict' }),
    // #248 part 2: repointed off `owners` onto the party roster's Person.
    castByPersonId: text('cast_by_person_id').references(() => people.partyId, {
      onDelete: 'set null',
    }),
    // Snapshot of lots.vote_weight when this vote was recorded.
    // Correcting a property's weight later must not silently rewrite past
    // tallies — same reasoning as reports.sources_json.
    weight: integer('weight').notNull(),
    // Member motions are yes/no/abstain. `recused` and `absent` are board
    // roll-call concepts and are deliberately absent here.
    choice: text('choice', { enum: ['yes', 'no', 'abstain'] }).notNull(),
    // No ON DELETE action, and since #248 part 2 that is a DECISION rather
    // than an artifact. It began as one: the column was added by ALTER TABLE
    // in 0014, and drizzle-kit silently drops the action on an ALTER-added FK
    // (same trap as lots.vote_weight and board_terms.election_id).
    // Migration 0029 rebuilds this table and could have written any action, so
    // it re-declares NO ACTION on purpose — deleting a used proxy is refused
    // by the DELETE pre-check in /api/admin/proxies (ADR 0018, deletion IS the
    // revocation model), and NO ACTION's end-of-statement timing keeps a
    // meeting or election delete — which cascades into `proxies` and this
    // table alike — independent of which cascade SQLite runs first.
    proxyId: text('proxy_id').references(() => proxies.id),
  },
  // One vote per lot — this index is what enforces it.
  (t) => [
    uniqueIndex('member_votes_motion_property_unq').on(
      t.motionId,
      t.propertyId,
    ),
    // Leading with `motion_id`, the unique index cannot answer "what has this
    // lot voted on"; the transfer-effects engine's open-motion vote reset and
    // its backdated-action sweep both ask that (#237). Added by 0031.
    index('member_votes_property_id_idx').on(t.propertyId),
  ],
);

export const documents = sqliteTable(
  'documents',
  {
    id: text('id').primaryKey(),
    title: text('title').notNull(),
    category: text('category').notNull(),
    visibility: text('visibility', { enum: ['public', 'homeowner', 'board'] })
      .notNull()
      .default('board'),
    r2Key: text('r2_key').notNull(),
    filename: text('filename').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    contentType: text('content_type').notNull(),
    contentHash: text('content_hash'),
    // Set when a board member explicitly keeps this file during duplicate
    // review. Non-null ⇒ verified/kept; reset to null when a matching new
    // document is uploaded so the group resurfaces. keep_verified_by is the
    // resolving board user id (audit trail).
    keepVerifiedAt: integer('keep_verified_at', { mode: 'timestamp' }),
    keepVerifiedBy: text('keep_verified_by'),
    // Outcome of RAG-twin generation on upload: 'ok' (rag/<id>.md written,
    // searchable at the next AI Search sync) or 'unsupported' (scan/unsupported
    // format — downloadable but not assistant-searchable). Null for documents
    // loaded by the offline corpus importer, which already have twins.
    ragStatus: text('rag_status', { enum: ['ok', 'unsupported'] }),
    // The Account that uploaded or imported this document (#290). Plain text
    // with no FK, like every actor column, so removing an Account never erases
    // attribution. Null = not recorded (rows that predate migration 0039).
    uploadedBy: text('uploaded_by'),
    // Tenant-Visible (#294, ADR 0028): a homeowner-tier document the board has
    // marked for tenants to see. Migration 0042's CHECK allows the mark only
    // while `visibility` is 'homeowner'.
    tenantVisible: integer('tenant_visible', { mode: 'boolean' })
      .notNull()
      .default(false),
    // Document Description (#732, migration 0052): optional board-written
    // plain text, at most 300 characters by CHECK. Null when none is written.
    description: text('description'),
    // Document Date (#732, migration 0052): the date the document carries, a
    // year, month or day as `YYYY`, `YYYY-MM` or `YYYY-MM-DD`, never padded
    // (CHECK on the shape). Null when undated; never Drive's modified time.
    documentDate: text('document_date'),
    uploadedAt: integer('uploaded_at', { mode: 'timestamp' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
  },
  // Public/tier reads filter by visibility; dedup looks up by content hash.
  (t) => [
    index('documents_visibility_idx').on(t.visibility),
    index('documents_content_hash_idx').on(t.contentHash),
  ],
);

// Meeting Attachments (#731, migration 0051): the library documents a meeting
// carries, each with a fixed role and its place in the meeting's order. Each
// keeps its document's own tier, so every read filters the document with
// `documentVisibleTo`. Deleting the meeting or the document removes the
// attachment; removing an attachment leaves the document.
export const meetingDocuments = sqliteTable(
  'meeting_documents',
  {
    meetingId: text('meeting_id')
      .notNull()
      .references(() => meetings.id, { onDelete: 'cascade' }),
    documentId: text('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    role: text('role', { enum: MEETING_ATTACHMENT_ROLES }).notNull(),
    position: integer('position').notNull(),
  },
  (t) => [
    // A document attaches to a meeting at most once.
    primaryKey({ columns: [t.meetingId, t.documentId] }),
    // A meeting has at most one Minutes attachment.
    uniqueIndex('meeting_documents_one_minutes_unq')
      .on(t.meetingId)
      .where(sql`${t.role} = 'minutes'`),
    uniqueIndex('meeting_documents_meeting_position_unq').on(
      t.meetingId,
      t.position,
    ),
    index('meeting_documents_document_idx').on(t.documentId),
    check(
      'meeting_documents_role_check',
      sql`${t.role} IN ('agenda', 'minutes', 'treasurers_report', 'supporting')`,
    ),
    check(
      'meeting_documents_position_check',
      sql`typeof(${t.position}) = 'integer' AND ${t.position} >= 0`,
    ),
  ],
);

export const announcements = sqliteTable(
  'announcements',
  {
    id: text('id').primaryKey(),
    title: text('title').notNull(),
    // #729: a draft may leave its body, tier and category blank; migration
    // 0048's CHECK requires all three once `publish_on` is set.
    body: text('body'),
    // The Publish Day, an Association Day: none is a Draft, a later day is
    // Scheduled, today or earlier is Published. Replaces the hand-typed date,
    // whose column 0049 dropped (#795).
    publishOn: text('publish_on'),
    pinned: integer('pinned', { mode: 'boolean' }).notNull().default(false),
    // No default: a blank tier never falls back to `public`.
    visibility: text('visibility', { enum: ['public', 'homeowner', 'board'] }),
    // #728: one Announcement Category, CHECK-bounded by migrations 0047/0048.
    category: text('category', { enum: ANNOUNCEMENT_CATEGORY_KEYS }),
  },
  // Readers filter by tier and Publish Day, and sort by the day.
  (t) => [
    index('announcements_visibility_publish_on_idx').on(
      t.visibility,
      t.publishOn,
    ),
  ],
);

// #744: FAQ Entries, the board's questions on the home page. All public, so
// no tier column. Migration 0054 holds every limit, the both-or-neither link
// pairs and the link-target shape in CHECKs; `src/lib/faq.ts` holds the same
// limits for the route and the editor. `position` is the board's order with no
// unique index, so a reorder can rewrite every row in one statement.
export const faqEntries = sqliteTable(
  'faq_entries',
  {
    id: text('id').primaryKey(),
    question: text('question').notNull(),
    answer: text('answer').notNull(),
    link1Label: text('link1_label'),
    link1Target: text('link1_target'),
    link2Label: text('link2_label'),
    link2Target: text('link2_target'),
    shownWhen: text('shown_when', { enum: FAQ_SHOWN_WHEN }).notNull(),
    position: integer('position').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [
    index('faq_entries_position_idx').on(t.position),
    check(
      'faq_entries_shown_when_check',
      sql`${t.shownWhen} IN ('always', 'resident_mode', 'official_mode', 'live_voting_off', 'live_voting_on')`,
    ),
    check(
      'faq_entries_position_check',
      sql`typeof(${t.position}) = 'integer' AND ${t.position} >= 0`,
    ),
  ],
);

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
});

/**
 * The append-only audit ledger for site feature-gate transitions (#363, ADR
 * 0024 "Two flags, both required, both fail-closed"). One row per
 * `POST /api/admin/site` `setGate` compare-and-swap that actually applied —
 * `key` names the gate (see `SITE_GATE_KEYS` in `src/lib/types.ts`),
 * `old_value`/`new_value` are the literal `'true'`/`'false'` text the stored
 * JSON carries. Deliberately separate from `audit_events`: that table's
 * `family` CHECK is the party roster's ledger, and a site setting has no
 * roster fact to attach to. No route may UPDATE or DELETE a row here.
 */
export const settingChanges = sqliteTable(
  'setting_changes',
  {
    id: text('id').primaryKey(),
    key: text('key').notNull(),
    oldValue: text('old_value').notNull(),
    newValue: text('new_value').notNull(),
    actingAccountId: text('acting_account_id').notNull(),
    recordedAt: integer('recorded_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('setting_changes_key_recorded_at_idx').on(t.key, t.recordedAt)],
);

/**
 * The first Lot Record type (ADR 0024, #291): a violation observed against one
 * Lot.
 *
 * A Lot Record's audience is the parties holding Lot Authority over its
 * `lot_id`, plus Board Access — decided by the roster at read time, never by a
 * `visibility` column, which these tables deliberately do not have. Reads live
 * in `src/server/lot-records/`, never in `content/reads.ts`, and scope inside
 * the query rather than filtering in TypeScript.
 *
 * `internalNote` is board-only: the homeowner read projects it out as `null`
 * rather than relying on a component not to render it, the same admin-only
 * field discipline ADR 0017 and ADR 0018 already follow.
 *
 * `status` changes only through named transitions on the admin action bus,
 * never through a generic `PATCH`, matching resolutions and elections. Nothing
 * is hard-deleted: a mistaken record is `voided` with a reason, stays visible
 * to the board, and disappears from the homeowner surface.
 */
export const lotViolations = sqliteTable(
  'lot_violations',
  {
    id: text('id').primaryKey(),
    lotId: text('lot_id')
      .notNull()
      .references(() => lots.id, { onDelete: 'restrict' }),
    category: text('category', {
      enum: LOT_VIOLATION_CATEGORIES,
    }).notNull(),
    /** The Association Day the violation was observed, `YYYY-MM-DD`. */
    effectiveDay: text('effective_day').notNull(),
    summary: text('summary').notNull(),
    /** Board-only. Never sent to a homeowner caller. */
    internalNote: text('internal_note'),
    status: text('status', { enum: LOT_VIOLATION_STATUSES })
      .notNull()
      .default('open'),
    /** The acting ACCOUNT, provenance only — no FK, as `reports.created_by`. */
    createdBy: text('created_by').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [
    index('lot_violations_lot_effective_day_idx').on(t.lotId, t.effectiveDay),
    check(
      'lot_violations_category_check',
      sql`${t.category} IN ('architectural', 'maintenance', 'landscaping', 'parking', 'trash', 'pets', 'noise', 'other')`,
    ),
    check(
      'lot_violations_status_check',
      sql`${t.status} IN ('open', 'cured', 'closed', 'voided')`,
    ),
    // GLOB, not LIKE: `_` matches ANY character, so `LIKE '____-__-__'`
    // admits 'zzzz-99-99'. The read boundary compares this column
    // lexicographically against an Ownership's start_day, so a malformed day
    // sorts after every real start and would surface a record from outside the
    // reader's period. GLOB pins each position to a digit for the same cost.
    check(
      'lot_violations_effective_day_shape',
      sql`${t.effectiveDay} GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`,
    ),
    check(
      'lot_violations_summary_not_blank',
      sql`length(trim(${t.summary})) > 0`,
    ),
  ],
);

/**
 * The per-Lot dues ledger (ADR 0025, #295) — the second Lot Record type.
 *
 * Append-only and balance-forward. The balance is `SUM(amountCents)` over a
 * Lot's rows, never a stored column, so it cannot drift; a positive balance is
 * owed and a negative one is a credit. Signs are fixed by CHECK per `kind`, so
 * that sum is meaningful without interpreting the kind.
 *
 * Two rules cannot be same-row CHECKs and live in the `INSERT … SELECT` that
 * writes a reversal instead: its amount is exactly the negation of the entry it
 * reverses, and a reversal may not itself be reversed.
 *
 * `reference` is board-only, `recordedBy` is NULL exactly for provider-sourced
 * rows, and `operationKey` is UNIQUE so a double submit — or a redelivered
 * provider event — posts nothing twice.
 */
export const duesLedgerEntries = sqliteTable(
  'dues_ledger_entries',
  {
    id: text('id').primaryKey(),
    lotId: text('lot_id')
      .notNull()
      .references(() => lots.id, { onDelete: 'restrict' }),
    kind: text('kind', { enum: DUES_LEDGER_KINDS }).notNull(),
    /** Integer CENTS, signed. Never a float, never parsed with `||`. */
    amountCents: integer('amount_cents').notNull(),
    effectiveDay: text('effective_day').notNull(),
    /** Homeowner-visible. The board's own note is `reference`. */
    description: text('description').notNull(),
    category: text('category', { enum: DUES_CHARGE_CATEGORIES }),
    method: text('method', { enum: DUES_PAYMENT_METHODS }),
    /** Board-only, such as a check number. Projected out of homeowner reads. */
    reference: text('reference'),
    source: text('source', { enum: DUES_ENTRY_SOURCES }).notNull(),
    /**
     * The provider payment this row was credited from, carried on every
     * provider-sourced row (credit, withdrawal and reinstatement alike). No FK:
     * the column predates `payments` (migration `0046`), and adding one would
     * mean rebuilding this table; the application path in
     * `src/server/payments/` is its only writer.
     */
    paymentId: text('payment_id'),
    reversesEntryId: text('reverses_entry_id').references(
      (): AnySQLiteColumn => duesLedgerEntries.id,
      { onDelete: 'restrict' },
    ),
    /** The acting ACCOUNT; NULL exactly when `source = 'provider'`. */
    recordedBy: text('recorded_by'),
    recordedAt: integer('recorded_at', { mode: 'timestamp_ms' }).notNull(),
    operationKey: text('operation_key').notNull(),
  },
  (t) => [
    // (operationKey, lotId): ADR 0025's bulk action posts one assessment to
    // every Lot under ONE key, which a bare unique on the key alone makes
    // impossible. The composite still makes a double submit a no-op, per Lot.
    uniqueIndex('dues_ledger_entries_operation_key_lot_unq').on(
      t.operationKey,
      t.lotId,
    ),
    // Migration `0046` replaced `0036`'s partial UNIQUE on `payment_id` with
    // this plain index (ADR 0025's 2026-11-06 amendment): a payment can carry
    // a credit, a withdrawal and a reinstatement, so per-effect uniqueness is a
    // deterministic `operation_key`, held by the composite unique above.
    index('dues_ledger_entries_payment_idx').on(t.paymentId),
    uniqueIndex('dues_ledger_entries_reverses_unq').on(t.reversesEntryId),
    index('dues_ledger_entries_lot_effective_day_idx').on(
      t.lotId,
      t.effectiveDay,
    ),
    check(
      'dues_ledger_entries_kind_check',
      sql`${t.kind} IN ('charge', 'payment', 'adjustment', 'reversal')`,
    ),
    check(
      'dues_ledger_entries_source_check',
      sql`${t.source} IN ('board', 'provider')`,
    ),
    check(
      'dues_ledger_entries_effective_day_shape',
      sql`${t.effectiveDay} GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`,
    ),
    check(
      'dues_ledger_entries_description_not_blank',
      sql`length(trim(${t.description})) > 0`,
    ),
    check(
      'dues_ledger_entries_sign_by_kind',
      sql`(${t.kind} = 'charge' AND ${t.amountCents} > 0)
        OR (${t.kind} = 'payment' AND ${t.amountCents} < 0)
        OR (${t.kind} IN ('adjustment', 'reversal') AND ${t.amountCents} <> 0)`,
    ),
    check(
      'dues_ledger_entries_category_check',
      sql`${t.category} IS NULL OR ${t.category} IN ('assessment', 'special_assessment', 'late_fee', 'fine', 'other')`,
    ),
    check(
      'dues_ledger_entries_method_check',
      sql`${t.method} IS NULL OR ${t.method} IN ('online', 'check', 'cash', 'other')`,
    ),
    check(
      'dues_ledger_entries_category_on_charges',
      sql`(${t.kind} = 'charge') = (${t.category} IS NOT NULL)`,
    ),
    check(
      'dues_ledger_entries_method_on_payments',
      sql`(${t.kind} = 'payment') = (${t.method} IS NOT NULL)`,
    ),
    check(
      'dues_ledger_entries_reverses_on_reversals',
      sql`(${t.kind} = 'reversal') = (${t.reversesEntryId} IS NOT NULL)`,
    ),
    check(
      'dues_ledger_entries_recorded_by_shape',
      sql`(${t.source} = 'provider') = (${t.recordedBy} IS NULL)`,
    ),
    // A provider row exists because a verified event said money moved, so it
    // is a payment or the reversal of one — never a charge with no accountable
    // account behind it.
    check(
      'dues_ledger_entries_provider_kind',
      sql`${t.source} = 'board' OR ${t.kind} IN ('payment', 'reversal')`,
    ),
    check(
      'dues_ledger_entries_payment_id_source',
      sql`${t.paymentId} IS NULL OR ${t.source} = 'provider'`,
    ),
  ],
);

/**
 * The shared event log for every Lot Record type (ADR 0024, #291): one row per
 * create, transition, and void.
 *
 * The subject is `(recordType, recordId)` with **no** foreign key, because one
 * table serves several subject tables and SQLite cannot express a FK whose
 * target depends on another column. `recordType` is CHECK-bounded to the Lot
 * Record types that exist — `LOT_RECORD_TYPES` in `src/server/lot-records/` is
 * the TypeScript half of the same list, and the two are pinned together by
 * test — so the pair stays meaningful.
 *
 * Append-only by convention, as ADR 0022's ledger is: no route may UPDATE or
 * DELETE a row here, pinned by a static scan rather than by a trigger.
 */
export const lotRecordEvents = sqliteTable(
  'lot_record_events',
  {
    id: text('id').primaryKey(),
    recordType: text('record_type', { enum: LOT_RECORD_TYPES }).notNull(),
    recordId: text('record_id').notNull(),
    action: text('action', { enum: LOT_RECORD_ACTIONS }).notNull(),
    actingAccountId: text('acting_account_id').notNull(),
    /**
     * Why, for a transition or a void — a bounded code (migration `0035`),
     * never free text. See `LOT_RECORD_REASON_CODES`.
     */
    reasonCode: text('reason_code', { enum: LOT_RECORD_REASON_CODES }),
    recordedAt: integer('recorded_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [
    index('lot_record_events_subject_idx').on(
      t.recordType,
      t.recordId,
      t.recordedAt,
    ),
    check(
      'lot_record_events_record_type_check',
      sql`${t.recordType} IN ('lot_violations', 'dues_ledger_entries')`,
    ),
    check(
      'lot_record_events_action_check',
      sql`${t.action} IN ('created', 'cured', 'closed', 'reopened', 'voided', 'edited')`,
    ),
    // The actions belong to their subject: a violation has a lifecycle, a
    // ledger entry does not — it is appended and corrected by a further entry.
    check(
      'lot_record_events_action_for_subject',
      sql`${t.recordType} <> 'dues_ledger_entries' OR ${t.action} = 'created'`,
    ),
    check(
      'lot_record_events_reason_code_check',
      sql`${t.reasonCode} IS NULL OR ${t.reasonCode} IN ('entered_in_error', 'duplicate', 'superseded', 'homeowner_corrected', 'board_decision', 'other')`,
    ),
  ],
);

/**
 * ONLINE PAYMENTS (ADR 0025, migration `0046`, #539).
 *
 * One `payments` row is one attempt by a party to pay a Lot. Its `status` and
 * `ledgerState` are projections for display and reconciliation, written only
 * by the application path in `src/server/payments/`; the Dues Ledger is the
 * authority for money. None of these tables names a provider: `provider` is an
 * adapter id in a plain string.
 */
export const payments = sqliteTable(
  'payments',
  {
    id: text('id').primaryKey(),
    lotId: text('lot_id')
      .notNull()
      .references(() => lots.id, { onDelete: 'restrict' }),
    /** Integer CENTS, positive: what the payer asked to pay. */
    amountCents: integer('amount_cents').notNull(),
    /** NULL exactly when `origin = 'board_applied'`. */
    initiatedByPersonId: text('initiated_by_person_id').references(
      () => people.partyId,
      { onDelete: 'restrict' },
    ),
    origin: text('origin', { enum: PAYMENT_ORIGINS }).notNull(),
    provider: text('provider').notNull(),
    providerPaymentRef: text('provider_payment_ref'),
    status: text('status', { enum: PAYMENT_STATUSES }).notNull(),
    ledgerState: text('ledger_state', { enum: PAYMENT_LEDGER_STATES })
      .notNull()
      .default('none'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [
    uniqueIndex('payments_provider_ref_unq').on(
      t.provider,
      t.providerPaymentRef,
    ),
    index('payments_lot_idx').on(t.lotId, t.createdAt),
    index('payments_status_idx').on(t.status, t.createdAt),
    check('payments_amount_positive', sql`${t.amountCents} > 0`),
    check(
      'payments_origin_check',
      sql`${t.origin} IN ('checkout', 'board_applied')`,
    ),
    check(
      'payments_initiator_by_origin',
      sql`(${t.origin} = 'checkout') = (${t.initiatedByPersonId} IS NOT NULL)`,
    ),
    check('payments_provider_not_blank', sql`length(trim(${t.provider})) > 0`),
    check(
      'payments_ref_not_blank',
      sql`${t.providerPaymentRef} IS NULL OR length(trim(${t.providerPaymentRef})) > 0`,
    ),
    check(
      'payments_status_check',
      sql`${t.status} IN ('created', 'pending', 'succeeded', 'failed', 'canceled', 'expired')`,
    ),
    check(
      'payments_ledger_state_check',
      sql`${t.ledgerState} IN ('none', 'credited', 'withdrawn')`,
    ),
  ],
);

/**
 * Every verified fact received from a provider, normalized. Append-only. The
 * raw payload is never stored — it carries payer names, emails and bank
 * details the association does not need.
 */
export const paymentEvents = sqliteTable(
  'payment_events',
  {
    id: text('id').primaryKey(),
    provider: text('provider').notNull(),
    providerEventId: text('provider_event_id').notNull(),
    /** NULL exactly when `outcome = 'unmatched'`. */
    paymentId: text('payment_id').references(() => payments.id, {
      onDelete: 'restrict',
    }),
    /** Kept so an unmatched fact can later be applied to a Lot. */
    providerPaymentRef: text('provider_payment_ref'),
    type: text('type', { enum: PAYMENT_EVENT_TYPES }).notNull(),
    /** A magnitude in integer cents; the ledger entry carries the sign. */
    amountCents: integer('amount_cents').notNull(),
    currency: text('currency').notNull(),
    /** The provider's time. */
    occurredAt: integer('occurred_at', { mode: 'timestamp_ms' }).notNull(),
    receivedAt: integer('received_at', { mode: 'timestamp_ms' }).notNull(),
    via: text('via', { enum: PAYMENT_EVENT_VIAS }).notNull(),
    outcome: text('outcome', { enum: PAYMENT_EVENT_OUTCOMES }).notNull(),
    /** The entry this event produced, if any. */
    ledgerEntryId: text('ledger_entry_id').references(
      () => duesLedgerEntries.id,
      { onDelete: 'restrict' },
    ),
  },
  (t) => [
    uniqueIndex('payment_events_provider_event_unq').on(
      t.provider,
      t.providerEventId,
    ),
    index('payment_events_payment_idx').on(t.paymentId, t.occurredAt),
    check(
      'payment_events_type_check',
      sql`${t.type} IN ('payment_pending', 'payment_succeeded', 'payment_failed', 'payment_canceled', 'funds_withdrawn', 'funds_reinstated', 'dispute_opened')`,
    ),
    check(
      'payment_events_via_check',
      sql`${t.via} IN ('webhook', 'reconciliation', 'board')`,
    ),
    check(
      'payment_events_outcome_check',
      sql`${t.outcome} IN ('applied', 'duplicate_effect', 'unmatched', 'exception')`,
    ),
    check('payment_events_amount_not_negative', sql`${t.amountCents} >= 0`),
    check(
      'payment_events_currency_shape',
      sql`${t.currency} GLOB '[a-z][a-z][a-z]'`,
    ),
    check(
      'payment_events_ref_not_blank',
      sql`${t.providerPaymentRef} IS NULL OR length(trim(${t.providerPaymentRef})) > 0`,
    ),
    check(
      'payment_events_unmatched_by_payment',
      sql`(${t.outcome} = 'unmatched') = (${t.paymentId} IS NULL)`,
    ),
    check(
      'payment_events_entry_by_outcome',
      sql`${t.ledgerEntryId} IS NULL OR ${t.outcome} IN ('applied', 'exception')`,
    ),
  ],
);

/** The board's queue for what the automatic path refused to decide. Append-only. */
export const paymentExceptions = sqliteTable(
  'payment_exceptions',
  {
    id: text('id').primaryKey(),
    paymentEventId: text('payment_event_id').references(
      () => paymentEvents.id,
      { onDelete: 'restrict' },
    ),
    paymentId: text('payment_id').references(() => payments.id, {
      onDelete: 'restrict',
    }),
    reason: text('reason', { enum: PAYMENT_EXCEPTION_REASONS }).notNull(),
    openedAt: integer('opened_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [
    uniqueIndex('payment_exceptions_stale_pending_unq')
      .on(t.paymentId)
      .where(sql`${t.reason} = 'stale_pending'`),
    index('payment_exceptions_payment_idx').on(t.paymentId),
    check(
      'payment_exceptions_reason_check',
      sql`${t.reason} IN ('amount_mismatch', 'currency_mismatch', 'unmatched_payment', 'funds_withdrawn', 'dispute_opened', 'partial_withdrawal', 'withdrawal_without_credit', 'possible_duplicate', 'stale_pending')`,
    ),
    check(
      'payment_exceptions_has_subject',
      sql`${t.paymentEventId} IS NOT NULL OR ${t.paymentId} IS NOT NULL`,
    ),
  ],
);

/**
 * How an exception was closed — appended, never an edit of the opening row.
 * An open exception is one with no resolution.
 */
export const paymentExceptionResolutions = sqliteTable(
  'payment_exception_resolutions',
  {
    id: text('id').primaryKey(),
    exceptionId: text('exception_id')
      .notNull()
      .references(() => paymentExceptions.id, { onDelete: 'restrict' }),
    resolution: text('resolution', { enum: PAYMENT_RESOLUTIONS }).notNull(),
    /** Board-only. */
    note: text('note'),
    /** NULL exactly when the system resolved it (`funds_reinstated`). */
    actingAccountId: text('acting_account_id'),
    resolvedAt: integer('resolved_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [
    uniqueIndex('payment_exception_resolutions_exception_unq').on(
      t.exceptionId,
    ),
    check(
      'payment_exception_resolutions_resolution_check',
      sql`${t.resolution} IN ('reviewed_no_action', 'corrected_by_entry', 'applied_to_lot', 'funds_reinstated', 'other')`,
    ),
    check(
      'payment_exception_resolutions_actor_shape',
      sql`(${t.actingAccountId} IS NULL) = (${t.resolution} = 'funds_reinstated')`,
    ),
  ],
);

export const reports = sqliteTable(
  'reports',
  {
    id: text('id').primaryKey(),
    topic: text('topic').notNull(),
    templateKey: text('template_key'),
    // De-anonymized report text is retained for 90 days. The scheduled sweep
    // and every roster redaction replace it with a fixed non-PII notice while
    // retaining the row's audit metadata; sources_json is cleared with it.
    contentMd: text('content_md').notNull(),
    sourcesJson: text('sources_json').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
    // Requesting board member's user id. Plain text (no FK) — audit trail only,
    // same pattern as documents.keep_verified_by.
    createdBy: text('created_by').notNull(),
  },
  // Cursor-paginated history reads order by (createdAt, id) descending.
  (t) => [index('reports_created_at_idx').on(t.createdAt)],
);

// A standing resolution. First-class and durable rather than a flag on a
// motion: amending creates a NEW resolution that supersedes the old one, which
// makes "what rule is in force today" a single indexed query instead of a
// replay of every motion ever passed. Keeping motions separate also preserves
// what the board DECLINED to do, which a resolutions-only model discards.
export const resolutions = sqliteTable(
  'resolutions',
  {
    id: text('id').primaryKey(),
    // Board-entered, e.g. R-2026-03. Unique catches collisions; the admin form
    // suggests the next number as a hint. Auto-generation would need a counter
    // row and a race story for no real benefit at this volume.
    number: text('number').notNull(),
    title: text('title').notNull(),
    bodyMd: text('body_md').notNull(),
    // Null while draft — a resolution being typed up before adoption has no
    // effective date to invent.
    effectiveDate: text('effective_date'),
    status: text('status', {
      enum: ['draft', 'in_force', 'superseded', 'repealed'],
    })
      .notNull()
      .default('draft'),
    adoptedByMotionId: text('adopted_by_motion_id').references(
      () => motions.id,
      { onDelete: 'set null' },
    ),
    // Self-reference. RESTRICT, not SET NULL: a resolution that something else
    // supersedes must not be deletable out from under the chain, because the
    // chain is what makes the history readable. Declared as a plain column
    // here; the FK itself is added below via foreignKey() because Drizzle
    // cannot express a self-reference inline in the same table literal.
    supersedesId: text('supersedes_id'),
    visibility: text('visibility', { enum: ['public', 'homeowner', 'board'] })
      .notNull()
      .default('board'),
    createdBy: text('created_by').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
  },
  // `number` unique: two resolutions cannot share a citation.
  // `supersedes_id` unique: two resolutions cannot both claim to replace the
  // same predecessor, which would fork the chain. SQLite treats NULLs as
  // distinct, so unlinked resolutions are unaffected.
  // `status` indexed: the public read and "what's in force" both filter on it.
  (t) => [
    uniqueIndex('resolutions_number_unq').on(t.number),
    uniqueIndex('resolutions_supersedes_unq').on(t.supersedesId),
    index('resolutions_status_idx').on(t.status),
    foreignKey({
      columns: [t.supersedesId],
      foreignColumns: [t.id],
      name: 'resolutions_supersedes_id_resolutions_id_fk',
    }).onDelete('restrict'),
  ],
);

export const elections = sqliteTable(
  'elections',
  {
    id: text('id').primaryKey(),
    // SET NULL, never CASCADE: an election may stand alone, and deleting a
    // draft meeting must never destroy a certified election.
    meetingId: text('meeting_id').references(() => meetings.id, {
      onDelete: 'set null',
    }),
    title: text('title').notNull(),
    seats: integer('seats').notNull(),
    electionDate: text('election_date').notNull(),
    // Decides which tally write path is legal. `recorded`: the board types
    // tallies from a paper count. `conducted` (PR 6): tallies are
    // increment-only and the board can never type one. Create-immutable —
    // mutating it would BE the bypass of every guard built on it.
    source: text('source', { enum: ['recorded', 'conducted'] })
      .notNull()
      .default('recorded'),
    status: text('status', {
      enum: ['draft', 'open', 'closed', 'certified', 'void'],
    })
      .notNull()
      .default('draft'),
    visibility: text('visibility', { enum: ['public', 'homeowner', 'board'] })
      .notNull()
      .default('board'),
    certifiedAt: integer('certified_at', { mode: 'timestamp' }),
    certifiedBy: text('certified_by'),
    // The Association Calendar entry this election is (#739, migration
    // 0053), as on `meetings`.
    calendarEntryId: text('calendar_entry_id'),
    createdBy: text('created_by').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
  },
  (t) => [
    index('elections_status_idx').on(t.status),
    index('elections_meeting_id_idx').on(t.meetingId),
  ],
);

export const electionEligibility = sqliteTable(
  'election_eligibility',
  {
    electionId: text('election_id')
      .notNull()
      .references(() => elections.id, { onDelete: 'cascade' }),
    propertyId: text('property_id')
      .notNull()
      .references(() => lots.id, { onDelete: 'restrict' }),
    weight: integer('weight').notNull(),
  },
  (t) => [
    uniqueIndex('election_eligibility_parent_property_unq').on(
      t.electionId,
      t.propertyId,
    ),
    check('election_eligibility_weight_nonnegative', sql`${t.weight} >= 0`),
  ],
);

export const candidates = sqliteTable(
  'candidates',
  {
    id: text('id').primaryKey(),
    electionId: text('election_id')
      .notNull()
      .references(() => elections.id, { onDelete: 'cascade' }),
    // Required: a first-time candidate need not be on the roster yet.
    fullName: text('full_name').notNull(),
    // Nullable: a candidate is linked to a roster Person only when one exists.
    // ADR 0012's rule that a member who serves, leaves, and returns keeps ONE
    // identity is carried by the Party itself now, so certify no longer mints
    // an identity here — phase 3b (#218) stopped writing this column, and #248
    // repointed what remained at the party roster.
    personId: text('person_id').references(() => people.partyId, {
      onDelete: 'restrict',
    }),
    statementMd: text('statement_md'),
    sequence: integer('sequence').notNull(),
    // NULLABLE ON PURPOSE. NULL = not recorded; 0 = recorded as zero. Same
    // distinction tallyVotes.recorded protects for motions, where a motion
    // with no roll call must never render as a 0-0 tally.
    votes: integer('votes'),
    // Written by certify. Without it a certified election cannot answer "who
    // won" — and deriving winners from tallies is illegitimate here, since
    // this design refuses to derive them (tie-break rules vary by bylaws).
    won: integer('won', { mode: 'boolean' }).notNull().default(false),
    // A withdrawal is part of the record; deleting the candidate would erase
    // both it and any votes already tallied for them.
    withdrawn: integer('withdrawn', { mode: 'boolean' })
      .notNull()
      .default(false),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
    // NOTE: there is deliberately NO updatedAt on this table, breaking the
    // convention every other table follows. Conducted-election totals remain
    // NULL while voting is open and are derived from retained choices only at
    // close; a per-cast timestamp here would add a ballot-choice correlation
    // surface. Do not "fix" this omission.
  },
  (t) => [
    index('candidates_election_id_idx').on(t.electionId),
    uniqueIndex('candidates_election_sequence_unq').on(
      t.electionId,
      t.sequence,
    ),
  ],
);

export const ballotChoices = sqliteTable(
  'ballot_choices',
  {
    id: text('id').primaryKey(),
    electionId: text('election_id')
      .notNull()
      .references(() => elections.id, { onDelete: 'cascade' }),
    // NO ACTION, not RESTRICT, and the difference is timing rather than rule
    // (#248). Both refuse to delete a candidate that retained choices still
    // reference. They diverge only when the parent ELECTION is deleted, which
    // cascades to `candidates` and here alike: RESTRICT is checked IMMEDIATELY,
    // so whichever cascade SQLite ran first decided whether the delete
    // succeeded — a coin flip that rebuilding either table re-tosses. NO ACTION
    // is checked at END OF STATEMENT, by which point both rows are gone.
    candidateId: text('candidate_id')
      .notNull()
      .references(() => candidates.id, { onDelete: 'no action' }),
    weight: integer('weight').notNull(),
  },
  (t) => [
    index('ballot_choices_election_id_idx').on(t.electionId),
    check('ballot_choices_weight_nonnegative', sql`${t.weight} >= 0`),
  ],
);

export const ballots = sqliteTable(
  'ballots',
  {
    id: text('id').primaryKey(),
    electionId: text('election_id')
      .notNull()
      .references(() => elections.id, { onDelete: 'cascade' }),
    propertyId: text('property_id')
      .notNull()
      .references(() => lots.id, { onDelete: 'restrict' }),
    // Snapshot of lots.vote_weight, per ADR 0015, so correcting a lot's
    // weight later cannot rewrite a past turnout figure.
    weight: integer('weight').notNull(),
    // #248 part 2: repointed off `owners` onto the party roster's Person.
    castByPersonId: text('cast_by_person_id').references(() => people.partyId, {
      onDelete: 'set null',
    }),
    recordedAt: integer('recorded_at', { mode: 'timestamp' }).notNull(),
    // No ON DELETE action, and since #248 part 2 that is a DECISION rather
    // than an artifact. It began as one: the column was added by ALTER TABLE
    // in 0014, and drizzle-kit silently drops the action on an ALTER-added FK
    // (same trap as lots.vote_weight and board_terms.election_id).
    // Migration 0029 rebuilds this table and could have written any action, so
    // it re-declares NO ACTION on purpose — deleting a used proxy is refused
    // by the DELETE pre-check in /api/admin/proxies (ADR 0018, deletion IS the
    // revocation model), and NO ACTION's end-of-statement timing keeps a
    // meeting or election delete — which cascades into `proxies` and this
    // table alike — independent of which cascade SQLite runs first.
    proxyId: text('proxy_id').references(() => proxies.id),
  },
  // One ballot per lot per election. This row records ONLY that a lot returned
  // a ballot — it is turnout, and nothing else. There is no link from here to
  // a candidate, and none may ever be added.
  (t) => [
    uniqueIndex('ballots_election_property_unq').on(t.electionId, t.propertyId),
    index('ballots_election_id_idx').on(t.electionId),
    // Both indexes above lead with the election, so neither answers "what has
    // this lot cast" — the question the transfer-effects engine asks twice
    // when a Lot changes hands. Added by migration 0032 (#340), completing
    // what 0031 started for the two member tables.
    index('ballots_property_id_idx').on(t.propertyId),
  ],
);

// A proxy: one Person authorising a named holder to act for one lot at ONE
// occasion — a meeting or an election, never both, never neither, never
// open-ended. The CHECK lives in the schema so the database enforces it even
// against a direct write; the route's own validation exists only to make the
// failure readable. property/grantor are RESTRICT: a lot or a Person named on
// a recorded proxy is part of the record. meeting/election are CASCADE like
// member_attendance/ballots — the occasion's record owns its proxies. (A
// ballot can cite a meeting-scoped proxy via the "election held at this
// meeting" lookup rule even after the election's meetingId is later PATCHed
// away from this meeting — that link is a one-time write-time rule, not a
// standing one, so the "election held here" 409 on DELETE
// /api/admin/meetings alone cannot catch it. The route's own pre-check —
// any proxy scoped to this meeting cited by a ballot — closes that
// detachment path and returns a 409 instead of letting the cascade hit
// ballots.proxy_id's actionless FK.)
export const proxies = sqliteTable(
  'proxies',
  {
    id: text('id').primaryKey(),
    propertyId: text('property_id')
      .notNull()
      .references(() => lots.id, { onDelete: 'restrict' }),
    // #248 part 2: the grantor is a roster Person. A plain FK to
    // `people(party_id)` is how this schema says "must be a Person" — the
    // pattern `person_verifications.person_id` already sets. For an
    // organization-owned lot the signing human is the Representative, which is
    // the path ADR 0022 already routes org authority down.
    grantorPersonId: text('grantor_person_id')
      .notNull()
      .references(() => people.partyId, { onDelete: 'restrict' }),
    // A holder need not hold authority anywhere (spouse, neighbour, attorney)
    // — the name is the record. The Person link is recorded when it exists so
    // "whose proxies did Jane hold?" stays answerable.
    holderName: text('holder_name').notNull(),
    holderPersonId: text('holder_person_id').references(() => people.partyId, {
      onDelete: 'set null',
    }),
    meetingId: text('meeting_id').references(() => meetings.id, {
      onDelete: 'cascade',
    }),
    electionId: text('election_id').references(() => elections.id, {
      onDelete: 'cascade',
    }),
    createdBy: text('created_by').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
  },
  (t) => [
    check(
      'proxies_one_occasion',
      sql`(${t.meetingId} IS NOT NULL) <> (${t.electionId} IS NOT NULL)`,
    ),
    // One lot, one proxy per occasion. SQLite treats NULLs as distinct, so
    // the two indexes do not interfere — same property
    // resolutions_supersedes_unq relies on.
    uniqueIndex('proxies_property_meeting_unq').on(t.propertyId, t.meetingId),
    uniqueIndex('proxies_property_election_unq').on(t.propertyId, t.electionId),
    index('proxies_meeting_id_idx').on(t.meetingId),
    index('proxies_election_id_idx').on(t.electionId),
  ],
);

// #290 slice 2 (ADR 0027): the association's one Google Drive connection,
// migration 0040. A single row (`id` = 1) so every write is a compare-and-swap
// on `revision`; no row = disconnected. Times are epoch milliseconds. The
// refresh token is stored only sealed (src/server/drive/seal.ts).
export const driveConnection = sqliteTable(
  'drive_connection',
  {
    id: integer('id').primaryKey(),
    status: text('status', { enum: ['connected', 'broken'] }).notNull(),
    googleSub: text('google_sub').notNull(),
    googleEmail: text('google_email').notNull(),
    refreshTokenSealed: text('refresh_token_sealed'),
    keyVersion: integer('key_version').notNull().default(1),
    grantedScope: text('granted_scope').notNull(),
    connectedBy: text('connected_by').notNull(),
    connectedAt: integer('connected_at').notNull(),
    lastUsedAt: integer('last_used_at'),
    lastRefreshedAt: integer('last_refreshed_at'),
    brokenAt: integer('broken_at'),
    brokenReason: text('broken_reason'),
    revision: integer('revision').notNull().default(1),
  },
  () => [
    check('drive_connection_singleton', sql`"id" = 1`),
    check(
      'drive_connection_status_check',
      sql`"status" IN ('connected', 'broken')`,
    ),
    check(
      'drive_connection_credential_shape',
      sql`("status" = 'connected') = ("refresh_token_sealed" IS NOT NULL)`,
    ),
    check(
      'drive_connection_broken_shape',
      sql`("status" = 'broken') = ("broken_at" IS NOT NULL)`,
    ),
  ],
);

// #290 slice 3: where each imported document came from in the association's
// Google Drive (migration 0041). Removed with its document; the unique index
// on (file, modifiedTime) is the Drive-duplicate rule inside the write.
export const driveImports = sqliteTable(
  'drive_imports',
  {
    documentId: text('document_id')
      .primaryKey()
      .references(() => documents.id, { onDelete: 'cascade' }),
    driveFileId: text('drive_file_id').notNull(),
    driveMimeType: text('drive_mime_type').notNull(),
    driveModifiedTime: text('drive_modified_time').notNull(),
    exportFormat: text('export_format', { enum: ['pdf', 'xlsx'] }),
    googleSub: text('google_sub').notNull(),
    importedAt: integer('imported_at').notNull(),
  },
  (t) => [
    uniqueIndex('drive_imports_file_version').on(
      t.driveFileId,
      t.driveModifiedTime,
    ),
    check(
      'drive_imports_export_format_check',
      sql`"export_format" IS NULL OR "export_format" IN ('pdf', 'xlsx')`,
    ),
  ],
);
