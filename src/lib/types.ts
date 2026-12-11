// Shared data shapes for site content.
import { normalizeHeroPhoto } from './hero-photo';

export type Visibility = 'public' | 'homeowner' | 'board';

/**
 * The Announcement Categories (#728), in tab order. Migration 0047's CHECK
 * holds the same keys. "Homeowners" is the tier badge, not a category.
 */
export const ANNOUNCEMENT_CATEGORY_KEYS = [
  'meetings',
  'forms',
  'community',
  'general',
] as const;

export type AnnouncementCategory = (typeof ANNOUNCEMENT_CATEGORY_KEYS)[number];

// Keyed by the union, so a category added to the list fails the build here
// until it has a label.
const ANNOUNCEMENT_CATEGORY_LABELS: Record<AnnouncementCategory, string> = {
  meetings: 'Meetings',
  forms: 'Forms',
  community: 'Community',
  general: 'General',
};

export const ANNOUNCEMENT_CATEGORIES = ANNOUNCEMENT_CATEGORY_KEYS.map(
  (key) => ({ key, label: ANNOUNCEMENT_CATEGORY_LABELS[key] }),
);

/** A category's label, as readers see it. */
export function announcementCategoryLabel(key: AnnouncementCategory): string {
  return ANNOUNCEMENT_CATEGORY_LABELS[key];
}

/** The category a `?category=` value names, or undefined (All) for any other. */
export function parseAnnouncementCategory(
  value: string | null | undefined,
): AnnouncementCategory | undefined {
  return ANNOUNCEMENT_CATEGORY_KEYS.find((k) => k === value);
}

/** A published announcement, as readers see it. */
export interface Announcement {
  id: string;
  title: string;
  body: string; // plain text / simple markdown-ish; rendered with line breaks
  /** The Publish Day (#729), an Association Day such as "2026-06-28". */
  publishOn: string;
  pinned?: boolean;
  visibility: Visibility;
  category: AnnouncementCategory;
}

/**
 * An announcement's state (#729), derived from its Publish Day and today's
 * Association Day: none is a Draft, a later day is Scheduled, today or earlier
 * is Published. Nothing stores it.
 */
export type AnnouncementState = 'draft' | 'scheduled' | 'published';

/** Every announcement, as the admin list sees it: a draft may have gaps. */
export interface AdminAnnouncement {
  id: string;
  title: string;
  body: string | null;
  publishOn: string | null;
  pinned: boolean;
  visibility: Visibility | null;
  category: AnnouncementCategory | null;
  state: AnnouncementState;
}

/**
 * The admin route's write actions (#729), each offered only in the states spec
 * #715's editor table lists: `save` keeps the Publish Day (a new post saves as
 * a draft), `publish` sets today's, `schedule` sets a later day, and `draft`
 * (Back to draft) and `unpublish` clear it.
 */
export const ANNOUNCEMENT_ACTIONS = [
  'save',
  'publish',
  'schedule',
  'draft',
  'unpublish',
] as const;

export type AnnouncementAction = (typeof ANNOUNCEMENT_ACTIONS)[number];

export interface DocumentItem {
  id: string;
  title: string;
  category: string; // e.g. "Governing Documents", "Meetings", "Forms"
  /** ISO date the document was added/updated. */
  updatedAt: string;
  /** ISO instant it was uploaded: the library's "Added <day>" (#733). */
  uploadedAt: string;
  /** The stored content type, which names its file type (#733). */
  contentType: string;
  visibility: Visibility;
  /** Marked for tenants to see (#294); only ever true on a homeowner document. */
  tenantVisible: boolean;
  /** Document Description (#732): board-written plain text; null when blank. */
  description: string | null;
  /** Document Date (#732): `YYYY`, `YYYY-MM` or `YYYY-MM-DD`; null when undated. */
  documentDate: string | null;
}

/** Board-only view of a document: DocumentItem plus its searchability status.
 * `ragStatus` is never included in the public `/api/content/documents` read. */
export interface AdminDocumentItem extends Omit<
  DocumentItem,
  'uploadedAt' | 'contentType'
> {
  ragStatus: 'ok' | 'unsupported' | null;
  filename: string;
  /** The Account that uploaded or imported it; null when not recorded. */
  uploadedBy: string | null;
  /** That Account's name; null when the Account no longer exists. */
  uploadedByName: string | null;
}

export interface DupeMember {
  id: string;
  title: string;
  filename: string;
  category: string;
  visibility: Visibility;
  sizeBytes: number;
  uploadedAt: string; // ISO
  contentHash?: string | null;
  /** ISO timestamp the file was kept-verified by a board member, else null. */
  verifiedAt: string | null;
}

export interface DupeGroupView {
  members: DupeMember[];
  suggestedKeepId: string;
  reason?: string;
  matchKind?: 'exact' | 'near';
  contentHash?: string | null;
  sameTier?: boolean;
  autoResolvable?: boolean;
  recommendation?: string;
}

export interface DuplicatesView {
  exact: DupeGroupView[];
  near: DupeGroupView[];
  remaining: number;
}

export interface PaymentOption {
  label: string; // e.g. "PayPal", "Venmo", "Zelle", "Mail a check"
  details: string; // instructions / handle / address
  url?: string; // optional button link (e.g. https://paypal.me/...)
}

export interface DuesSettings {
  amount: string; // free text, e.g. "$250 / year"
  dueDate: string; // free text, e.g. "Due January 31 each year"
  notes: string; // any extra info (late fees, etc.)
  paymentOptions: PaymentOption[];
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  contactEmail: string; // public contact email (shown on contact page)
  welcomeHeading: string;
  welcomeBody: string;
  /** When true, the site presents as the official HOA site (dues/board surfaces on, disclaimer off). */
  officialMode: boolean;
  liveVotingEnabled: boolean;
  /**
   * ADR 0024 (#291): publishes Lot Records — the per-Lot private audience for
   * dues balances and violations. Separate from `officialMode` on purpose:
   * adopting the site is one decision, publishing Lot-level financial and
   * enforcement records is another, and BOTH must be true for any Lot Record
   * surface to exist.
   */
  lotRecordsEnabled: boolean;
  /**
   * ADR 0028 (#294): lets owners request tenants and lets approved tenants see
   * the homeowner documents the board marks Tenant-Visible. Like
   * `lotRecordsEnabled`, it needs `officialMode` as well.
   */
  tenantAccessEnabled: boolean;
  /**
   * ADR 0025 (#538): lets a homeowner START an online dues payment. It needs
   * `officialMode` and `lotRecordsEnabled` as well, and a configured payment
   * provider. It gates starting only: a payment already in flight is still
   * recorded, and still shown, with it off.
   */
  onlinePaymentsEnabled: boolean;
  /** Footer "not affiliated" disclaimer (unofficial mode only); blank ⇒ built-in copy. */
  disclaimerText: string;
  /** /about page body; blank lines separate paragraphs; blank ⇒ built-in copy, or no page in official mode. */
  aboutBody: string;
  /**
   * The Popular chips (#735) on the home hero and an empty `/search`, each a
   * link to `/search?q=<word>`: at most `POPULAR_SEARCHES_MAX` words of at
   * most `POPULAR_SEARCH_MAX_LENGTH` characters. An empty list hides the line.
   */
  popularSearches: string[];
  /**
   * Photo mode (#742): show the stored hero photo in place of the seasonal
   * hero. A presentation field, not a gate: it travels in the Site Settings
   * `PUT`. It shows the photo only while `heroPhoto` holds one, and turning it
   * off keeps the photo.
   */
  heroPhotoMode: boolean;
  /**
   * The stored hero photo (#742), or null when none is. Only the hero-photo
   * routes write it; the Site Settings `PUT` keeps whatever is stored.
   */
  heroPhoto: HeroPhoto | null;
}

/**
 * The hero photo (#742): the id of its copies under `site/hero/<id>/` in R2,
 * served at `/media/hero/<id>/`, and the text shown with it.
 */
export interface HeroPhoto {
  id: string;
  /** Required: the photo is the hero's main content. */
  alt: string;
  /** The photographer's name, shown as "Photo by …"; blank shows no credit. */
  credit: string;
}

/** The most Popular chips Site Settings keeps (#735). */
export const POPULAR_SEARCHES_MAX = 5;
/** The longest Popular chip, in characters (#735). */
export const POPULAR_SEARCH_MAX_LENGTH = 24;

/** Characters as a reader counts them, not UTF-16 code units. */
const charCount = (s: string) => Array.from(s).length;

/**
 * What is wrong with a `popularSearches` value a Site Settings save sent, or
 * null when it is fine to save. A missing value is fine: it reads as the
 * default. Words are measured trimmed, the way they are stored.
 */
export function popularSearchesProblem(raw: unknown): string | null {
  if (raw === undefined) return null;
  if (!Array.isArray(raw)) return 'Popular searches must be a list of words.';
  if (raw.length > POPULAR_SEARCHES_MAX)
    return `Up to ${POPULAR_SEARCHES_MAX} popular searches.`;
  const seen = new Set<string>();
  for (const word of raw) {
    if (typeof word !== 'string') return 'Each popular search must be text.';
    const trimmed = word.trim();
    if (trimmed === '') return 'A popular search cannot be blank.';
    if (charCount(trimmed) > POPULAR_SEARCH_MAX_LENGTH)
      return `“${trimmed}” is longer than ${POPULAR_SEARCH_MAX_LENGTH} characters.`;
    // A chip searches case-insensitively, so "fence" repeats "Fence".
    const folded = trimmed.toLowerCase();
    if (seen.has(folded)) return `“${trimmed}” is listed twice.`;
    seen.add(folded);
  }
  return null;
}

/**
 * A stored `popularSearches` as the pages read it: the default while it was
 * never saved, otherwise the words that keep to the limits, trimmed, each
 * once.
 */
function normalizePopularSearches(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [...DEFAULT_SITE_SETTINGS.popularSearches];
  const seen = new Set<string>();
  return raw
    .filter((word): word is string => typeof word === 'string')
    .map((word) => word.trim())
    .filter((word) => {
      const folded = word.toLowerCase();
      if (word === '' || charCount(word) > POPULAR_SEARCH_MAX_LENGTH) {
        return false;
      }
      if (seen.has(folded)) return false;
      seen.add(folded);
      return true;
    })
    .slice(0, POPULAR_SEARCHES_MAX);
}

/**
 * Site feature gates: default-off, fail-closed flags that must be literal
 * JSON booleans. Per ADR 0024 ("Two flags, both required, both fail-closed")
 * and #363, a gate changes ONLY through the audited compare-and-swap
 * transition on `POST /api/admin/site` (`{ action: 'setGate', key, expected,
 * value }`) — never through the whole-blob `PUT`, which preserves whatever
 * is already stored for every key here. This is the one list both mechanisms
 * read, so a future gate (ADR 0024's `lotRecordsEnabled`, ADR 0025's
 * `onlinePaymentsEnabled`) joins both by being added here.
 */
export const SITE_GATE_KEYS = [
  'officialMode',
  'liveVotingEnabled',
  'lotRecordsEnabled',
  'tenantAccessEnabled',
  'onlinePaymentsEnabled',
] as const;
export type SiteGateKey = (typeof SITE_GATE_KEYS)[number];

/**
 * LOT RECORDS (ADR 0024, #291).
 *
 * A Lot Record is a record whose audience is the parties holding Lot Authority
 * over ONE Lot, plus Board Access — dues balances and violations first. It is
 * not a fourth content tier: `Visibility` is unchanged, and these tables carry
 * no visibility column.
 *
 * These lists live here, in the pure types module, because they are the single
 * source of truth for three consumers that must not disagree: the Drizzle
 * table definitions in `src/server/db/schema.ts`, the server module in
 * `src/server/lot-records/` (which re-exports `LOT_RECORD_TYPES`, where ADR
 * 0024 says to look for it), and the admin UI. The database CHECK constraints
 * in migration `0034` are the fourth, and a test pins them to these values,
 * since SQL cannot import TypeScript.
 */

/**
 * Every Lot Record table. The structural suites iterate this, so a new record
 * type added without its scoping test fails the build. `dues_ledger_entries`
 * joined it with ADR 0025's ledger (#295, migration `0036`), which widened the
 * `lot_record_events.record_type` CHECK to match.
 */
export const LOT_RECORD_TYPES = [
  'lot_violations',
  'dues_ledger_entries',
] as const;
export type LotRecordType = (typeof LOT_RECORD_TYPES)[number];

/** What a `lot_record_events` row can record having happened. */
export const LOT_RECORD_ACTIONS = [
  'created',
  'cured',
  'closed',
  'reopened',
  'voided',
  'edited',
] as const;
export type LotRecordAction = (typeof LOT_RECORD_ACTIONS)[number];

/**
 * The governing-document category a violation is recorded under. Deliberately
 * short and CHECK-bounded rather than free text: a category is what the board
 * reports on and what a homeowner sees, so it is vocabulary, not a note.
 * Widening it is a migration plus an edit here, which is the point.
 */
export const LOT_VIOLATION_CATEGORIES = [
  'architectural',
  'maintenance',
  'landscaping',
  'parking',
  'trash',
  'pets',
  'noise',
  'other',
] as const;
export type LotViolationCategory = (typeof LOT_VIOLATION_CATEGORIES)[number];

/**
 * One violation as the board's surface carries it — every field, every status,
 * including the board-only note. The homeowner shape is narrower and lives in
 * `src/server/lot-records/reads.ts`, which never selects `internalNote` at all;
 * these are deliberately not one type with optional fields, because an optional
 * field is a thing a component can forget to check.
 *
 * `recordedAt` crosses the wire as an ISO string, as every other admin detail
 * type does.
 */
export interface LotViolationDetail {
  id: string;
  lotId: string;
  category: LotViolationCategory;
  effectiveDay: string;
  summary: string;
  internalNote: string | null;
  status: LotViolationStatus;
  createdBy: string;
  recordedAt: string;
}

/**
 * One ledger entry as the board's surface carries it — every column,
 * including the board-only `reference`. The homeowner shape is narrower and
 * lives in `src/server/lot-records/reads.ts`; keeping it out of this module is
 * what stops a client component importing it by accident.
 */
export interface AdminDuesEntryDetail {
  id: string;
  lotId: string;
  kind: DuesLedgerKind;
  amountCents: number;
  effectiveDay: string;
  description: string;
  category: DuesChargeCategory | null;
  method: DuesPaymentMethod | null;
  reference: string | null;
  source: DuesEntrySource;
  paymentId: string | null;
  reversesEntryId: string | null;
  recordedBy: string | null;
  recordedAt: string;
  operationKey: string;
}

/** One entry in a Lot Record's history. */
export interface LotRecordEventDetail {
  id: string;
  recordType: LotRecordType;
  recordId: string;
  action: LotRecordAction;
  actingAccountId: string;
  reasonCode: LotRecordReasonCode | null;
  recordedAt: string;
}

/**
 * Why a Lot Record moved state or was voided — a bounded CODE, never free
 * text. `lot_record_events.reason_code` is read by the board and is kept free
 * of resident-identifying prose on purpose: a reason typed into a box ends up
 * naming people, and this column is not covered by Roster Redaction. Detail
 * that genuinely belongs on the record goes in the record's own board-only
 * note, which redaction and the read helpers both know about.
 */
export const LOT_RECORD_REASON_CODES = [
  'entered_in_error',
  'duplicate',
  'superseded',
  'homeowner_corrected',
  'board_decision',
  'other',
] as const;
export type LotRecordReasonCode = (typeof LOT_RECORD_REASON_CODES)[number];

/**
 * THE DUES LEDGER (ADR 0025, #295).
 *
 * Append-only and balance-forward: the balance is `SUM(amount_cents)` over a
 * Lot's entries, so a positive balance is owed and a negative one is a credit,
 * and there is no stored figure to drift. Amounts are integer CENTS —
 * never a float, and never a string defaulted with `||`, which for money is
 * how a typed 0 becomes someone's whole balance.
 *
 * Nothing is ever updated or deleted. A mistaken entry is corrected by a
 * `reversal`, and a real-world credit or debit such as a board-approved waiver
 * is an `adjustment`.
 */
export const DUES_LEDGER_KINDS = [
  'charge',
  'payment',
  'adjustment',
  'reversal',
] as const;
export type DuesLedgerKind = (typeof DUES_LEDGER_KINDS)[number];

/** What a charge is for. Charges only; NULL on every other kind. */
export const DUES_CHARGE_CATEGORIES = [
  'assessment',
  'special_assessment',
  'late_fee',
  'fine',
  'other',
] as const;
export type DuesChargeCategory = (typeof DUES_CHARGE_CATEGORIES)[number];

/** How a payment arrived. Payments only; NULL on every other kind. */
export const DUES_PAYMENT_METHODS = [
  'online',
  'check',
  'cash',
  'other',
] as const;
export type DuesPaymentMethod = (typeof DUES_PAYMENT_METHODS)[number];

/**
 * Who wrote the row. `provider` rows are credited from a verified provider
 * event and have no acting account; `board` rows always name one.
 */
export const DUES_ENTRY_SOURCES = ['board', 'provider'] as const;
export type DuesEntrySource = (typeof DUES_ENTRY_SOURCES)[number];

/**
 * ONLINE PAYMENTS (ADR 0025, #295 slice 5, #538).
 *
 * The vocabulary of the payment rail. Each list is also a CHECK in the
 * migration that created its table, and the two are pinned together by
 * `test/unit/payments-boundaries.test.ts`, since SQL cannot import TypeScript.
 *
 * `payments.status` and `payments.ledger_state` are operational projections
 * for display and reconciliation. The Dues Ledger stays the authority for
 * money.
 */
export const PAYMENT_STATUSES = [
  'created',
  'pending',
  'succeeded',
  'failed',
  'canceled',
  'expired',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** Whether the payment's money is on the ledger right now. */
export const PAYMENT_LEDGER_STATES = ['none', 'credited', 'withdrawn'] as const;
export type PaymentLedgerState = (typeof PAYMENT_LEDGER_STATES)[number];

/**
 * How the `payments` row came to exist: a homeowner's checkout, or the board
 * applying a payment taken in the provider's own dashboard to a Lot. Only the
 * second has no initiating Person.
 */
export const PAYMENT_ORIGINS = ['checkout', 'board_applied'] as const;
export type PaymentOrigin = (typeof PAYMENT_ORIGINS)[number];

/**
 * The normalized event vocabulary — the whole contract between a provider
 * adapter and the rest of the system (ADR 0025's table).
 */
export const PAYMENT_EVENT_TYPES = [
  'payment_pending',
  'payment_succeeded',
  'payment_failed',
  'payment_canceled',
  'funds_withdrawn',
  'funds_reinstated',
  'dispute_opened',
] as const;
export type PaymentEventType = (typeof PAYMENT_EVENT_TYPES)[number];

/**
 * How a fact reached the site: a provider webhook, the server's own pull from
 * the provider, or the board applying an unmatched fact to a Lot.
 */
export const PAYMENT_EVENT_VIAS = [
  'webhook',
  'reconciliation',
  'board',
] as const;
export type PaymentEventVia = (typeof PAYMENT_EVENT_VIAS)[number];

/** What recording one event did. */
export const PAYMENT_EVENT_OUTCOMES = [
  'applied',
  'duplicate_effect',
  'unmatched',
  'exception',
] as const;
export type PaymentEventOutcome = (typeof PAYMENT_EVENT_OUTCOMES)[number];

/** Why the automatic path handed a fact to the board instead of deciding. */
export const PAYMENT_EXCEPTION_REASONS = [
  'amount_mismatch',
  'currency_mismatch',
  'unmatched_payment',
  'funds_withdrawn',
  'dispute_opened',
  'partial_withdrawal',
  'withdrawal_without_credit',
  'possible_duplicate',
  'stale_pending',
] as const;
export type PaymentExceptionReason = (typeof PAYMENT_EXCEPTION_REASONS)[number];

/**
 * How an exception was closed. `funds_reinstated` is the one the system
 * records itself, with no acting account.
 */
export const PAYMENT_RESOLUTIONS = [
  'reviewed_no_action',
  'corrected_by_entry',
  'applied_to_lot',
  'funds_reinstated',
  'other',
] as const;
export type PaymentResolution = (typeof PAYMENT_RESOLUTIONS)[number];

/**
 * The resolutions a board member chooses (#545). `applied_to_lot` is written
 * only by applying an unmatched payment to a Lot, and `funds_reinstated` only
 * by the system, so neither is offered as a choice.
 */
export const BOARD_PAYMENT_RESOLUTIONS = [
  'reviewed_no_action',
  'corrected_by_entry',
  'other',
] as const satisfies readonly PaymentResolution[];
export type BoardPaymentResolution = (typeof BOARD_PAYMENT_RESOLUTIONS)[number];

/** The longest board-only note a resolution may carry. */
export const MAX_RESOLUTION_NOTE_LENGTH = 2000;

/** One online payment as the board lists it (ADR 0025, #545). */
export interface AdminPaymentSummary {
  id: string;
  lotId: string;
  amountCents: number;
  origin: PaymentOrigin;
  status: PaymentStatus;
  ledgerState: PaymentLedgerState;
  providerPaymentRef: string | null;
  /** When the payment started, as an ISO instant. */
  createdAt: string;
  /** How many of its exceptions have no resolution yet. */
  openExceptions: number;
}

/** One stored provider fact for a payment. */
export interface AdminPaymentEvent {
  id: string;
  providerEventId: string;
  type: PaymentEventType;
  amountCents: number;
  currency: string;
  /** The provider's time for the fact, as an ISO instant. */
  occurredAt: string;
  /** When the site recorded it, as an ISO instant. */
  receivedAt: string;
  via: PaymentEventVia;
  outcome: PaymentEventOutcome;
  ledgerEntryId: string | null;
}

/** A ledger entry one of the payment's facts wrote. */
export interface AdminPaymentEntry {
  id: string;
  kind: DuesLedgerKind;
  /** Signed, as the ledger stores it. */
  amountCents: number;
  effectiveDay: string;
  description: string;
  reversesEntryId: string | null;
}

/** How an exception was closed, once it was. */
export interface AdminPaymentResolution {
  resolution: PaymentResolution;
  note: string | null;
  /** NULL only when the system resolved it. */
  actingAccountId: string | null;
  resolvedAt: string;
}

/** One exception, open or resolved, on a payment's detail. */
export interface AdminPaymentException {
  id: string;
  reason: PaymentExceptionReason;
  openedAt: string;
  resolution: AdminPaymentResolution | null;
}

/** One payment with everything the board needs to investigate it. */
export interface AdminPaymentDetail extends AdminPaymentSummary {
  events: AdminPaymentEvent[];
  entries: AdminPaymentEntry[];
  exceptions: AdminPaymentException[];
}

/**
 * One exception in the board's open queue. An unmatched one cites no payment,
 * only the fact that opened it.
 */
export interface AdminOpenPaymentException {
  id: string;
  reason: PaymentExceptionReason;
  openedAt: string;
  paymentId: string | null;
  lotId: string | null;
  providerPaymentRef: string | null;
  /** The fact that opened it, when a fact did (`stale_pending` has none). */
  fact: {
    type: PaymentEventType;
    amountCents: number;
    currency: string;
    occurredAt: string;
  } | null;
  /** Whether the board can apply it to a Lot: a settled USD sale with a reference. */
  applicable: boolean;
}

/**
 * A violation's lifecycle. `voided` is the correction path — nothing is
 * hard-deleted; a voided record stays visible to the board and disappears from
 * the homeowner surface. Status moves only through named transitions.
 */
export const LOT_VIOLATION_STATUSES = [
  'open',
  'cured',
  'closed',
  'voided',
] as const;
export type LotViolationStatus = (typeof LOT_VIOLATION_STATUSES)[number];

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: 'The Valleys at Ashebrook Residents',
  tagline: 'Welcome to our community',
  contactEmail: '',
  // Blank, so the home hero uses the mode's built-in copy (#727, #676 §2);
  // `heroHeading` and `heroLede` in site.ts own the fallback.
  welcomeHeading: '',
  welcomeBody: '',
  officialMode: false,
  liveVotingEnabled: false,
  lotRecordsEnabled: false,
  tenantAccessEnabled: false,
  onlinePaymentsEnabled: false,
  disclaimerText: '',
  aboutBody: '',
  popularSearches: ['Fence', 'Budget', 'Minutes'],
  heroPhotoMode: false,
  heroPhoto: null,
};

/**
 * Coerce a raw parsed settings blob into a complete SiteSettings.
 * Applies the legacy `hoaName` -> `siteName` fallback and a strict boolean for officialMode.
 */
export function normalizeSiteSettings(raw: unknown): SiteSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >;
  const str = (v: unknown, fallback: string) =>
    typeof v === 'string' ? v : fallback;
  const legacyName = typeof r.hoaName === 'string' ? r.hoaName : undefined;
  const name =
    typeof r.siteName === 'string' && r.siteName.trim()
      ? r.siteName
      : (legacyName ?? DEFAULT_SITE_SETTINGS.siteName);
  return {
    siteName: name,
    tagline: str(r.tagline, DEFAULT_SITE_SETTINGS.tagline),
    contactEmail: str(r.contactEmail, DEFAULT_SITE_SETTINGS.contactEmail),
    welcomeHeading: str(r.welcomeHeading, DEFAULT_SITE_SETTINGS.welcomeHeading),
    welcomeBody: str(r.welcomeBody, DEFAULT_SITE_SETTINGS.welcomeBody),
    officialMode: r.officialMode === true,
    liveVotingEnabled: r.liveVotingEnabled === true,
    lotRecordsEnabled: r.lotRecordsEnabled === true,
    tenantAccessEnabled: r.tenantAccessEnabled === true,
    onlinePaymentsEnabled: r.onlinePaymentsEnabled === true,
    disclaimerText: str(r.disclaimerText, DEFAULT_SITE_SETTINGS.disclaimerText),
    aboutBody: str(r.aboutBody, DEFAULT_SITE_SETTINGS.aboutBody),
    popularSearches: normalizePopularSearches(r.popularSearches),
    heroPhotoMode: r.heroPhotoMode === true,
    heroPhoto: normalizeHeroPhoto(r.heroPhoto),
  };
}

export const DEFAULT_DUES_SETTINGS: DuesSettings = {
  amount: 'Amount to be announced',
  dueDate: '',
  notes: '',
  paymentOptions: [],
};

/**
 * Coerce a raw parsed dues blob into a complete DuesSettings: string fields,
 * a well-formed paymentOptions array, and payment urls restricted to http(s)
 * (the url is rendered as an <a href> in DuesInfo.tsx). Unknown keys are dropped.
 */
export function normalizeDuesSettings(raw: unknown): DuesSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >;
  const str = (v: unknown, fallback: string) =>
    typeof v === 'string' ? v : fallback;
  const rawOptions = Array.isArray(r.paymentOptions) ? r.paymentOptions : [];
  const paymentOptions: PaymentOption[] = rawOptions.map((o) => {
    const opt = (o && typeof o === 'object' ? o : {}) as Record<
      string,
      unknown
    >;
    const option: PaymentOption = {
      label: str(opt.label, ''),
      details: str(opt.details, ''),
    };
    if (typeof opt.url === 'string') {
      try {
        const u = new URL(opt.url);
        if (u.protocol === 'http:' || u.protocol === 'https:')
          option.url = opt.url;
      } catch {
        /* drop unparseable url */
      }
    }
    return option;
  });
  return {
    amount: str(r.amount, DEFAULT_DUES_SETTINGS.amount),
    dueDate: str(r.dueDate, DEFAULT_DUES_SETTINGS.dueDate),
    notes: str(r.notes, DEFAULT_DUES_SETTINGS.notes),
    paymentOptions,
  };
}

export const DOCUMENT_CATEGORIES = [
  'Governing Documents',
  'Policies',
  'Forms',
  'FAQs & How-To',
  'Budgets',
  'Financial Reports',
  'Bank & Payments',
  'Taxes',
  'Contracts',
  'Insurance',
  'Meetings',
  'Member Correspondence',
  'Legal & Collections',
  'Maps & Deeds',
  'Maintenance & Work Orders',
  'Rosters & Contacts',
] as const;

export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

/**
 * Each category's short label, the kind chip a document wears in Site Search
 * (#734, spec #715). Keyed by the union, so a new category fails the build
 * here until it has one.
 */
export const DOCUMENT_CATEGORY_CHIPS: Record<DocumentCategory, string> = {
  'Governing Documents': 'Governing',
  Policies: 'Policy',
  Forms: 'Form',
  'FAQs & How-To': 'How-to',
  Budgets: 'Budget',
  'Financial Reports': 'Financial',
  'Bank & Payments': 'Banking',
  Taxes: 'Tax',
  Contracts: 'Contract',
  Insurance: 'Insurance',
  Meetings: 'Minutes & agendas',
  'Member Correspondence': 'Letter',
  'Legal & Collections': 'Legal',
  'Maps & Deeds': 'Map',
  'Maintenance & Work Orders': 'Maintenance',
  'Rosters & Contacts': 'Roster',
};

/**
 * The library's category column in three groups, as the Documents artboard
 * draws them (#733). Every category is in exactly one group
 * (`test/unit/document-library.test.ts`).
 */
export const DOCUMENT_CATEGORY_GROUPS: ReadonlyArray<{
  title: string;
  categories: readonly DocumentCategory[];
}> = [
  {
    title: 'Rules & governance',
    categories: ['Governing Documents', 'Policies', 'Forms', 'FAQs & How-To'],
  },
  {
    title: 'Money',
    categories: [
      'Budgets',
      'Financial Reports',
      'Bank & Payments',
      'Taxes',
      'Insurance',
      'Contracts',
      'Legal & Collections',
    ],
  },
  {
    title: 'Records',
    categories: [
      'Meetings',
      'Member Correspondence',
      'Maps & Deeds',
      'Maintenance & Work Orders',
      'Rosters & Contacts',
    ],
  },
];

/** A Lot as the admin pickers see it (`GET /api/admin/roster-lots`). */
export interface LotSummary {
  id: string;
  address: string;
  unit: string | null;
  status: 'active' | 'inactive';
  /** Vote "shares" at member meetings. Always present, defaults to 1. */
  voteWeight: number;
}

export interface MemberUser {
  id: string;
  name: string;
  email: string;
  createdAt: string; // ISO
}

// ---------- Admin write-input validation ----------
// The site/dues settings normalizers above coerce-and-default (they never reject).
// Board content writes instead validate loudly: trim, cap length, check enums,
// drop unknown keys, and reject (with a field message) when a required field is
// empty — creating content is not the fail-open read path.

/** Max lengths, in characters, for board-managed write fields. */
export const INPUT_LIMITS = {
  title: 200,
  body: 10_000,
  address: 300,
  unit: 100,
  fullName: 200,
  notes: 2_000,
  email: 320,
  phone: 32,
  category: 100,
  propertyId: 100,
  assistantQuestion: 2_000,
  reportTopic: 200,
  officeTitle: 100,
  userId: 100,
  personId: 100,
  motionText: 2_000,
  meetingLocation: 200,
  summaryMd: 20_000,
  meetingAgenda: 5_000,
  // How many documents one meeting may carry; also bounds the write's binds.
  meetingAttachments: 50,
  resolutionNumber: 40,
  resolutionBody: 20_000,
  candidateStatement: 4_000,
  electionTitle: 200,
  // A Google Calendar entry id is at most 1024 characters (Calendar API v3).
  calendarEntryId: 1_024,
} as const;

/** Max length of a contact value, by the channel it is sent on. */
export const CONTACT_INPUT_LIMITS = {
  email: INPUT_LIMITS.email,
  sms: INPUT_LIMITS.phone,
} as const;

export type InputResult<T> =
  { ok: true; value: T } | { ok: false; error: string };

/**
 * An announcement's fields as a write carries them. `null` is a blank a draft
 * may keep; publishing needs all of them, which migration 0048's CHECK holds.
 */
export interface AnnouncementInput {
  title?: string;
  body?: string | null;
  pinned?: boolean;
  visibility?: Visibility | null;
  category?: AnnouncementCategory | null;
}

export interface PropertyInput {
  address?: string;
  unit?: string | null;
  status?: 'active' | 'inactive';
  notes?: string | null;
  voteWeight?: number;
}

type WriteMode = 'create' | 'patch';

const asRecord = (raw: unknown): Record<string, unknown> =>
  raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};

const fail = (error: string): InputResult<never> => ({ ok: false, error });

// A required ("core") string: must be present and non-empty on create; on patch
// it may be absent (not updated) but, if present, must still be non-empty.
function coreString(
  raw: Record<string, unknown>,
  key: string,
  max: number,
  label: string,
  mode: WriteMode,
): InputResult<string | undefined> {
  if (!(key in raw))
    return mode === 'create'
      ? fail(`${label} is required`)
      : { ok: true, value: undefined };
  const s = (typeof raw[key] === 'string' ? (raw[key] as string) : '').trim();
  if (!s) return fail(`${label} is required`);
  if (s.length > max)
    return fail(`${label} must be ${max} characters or fewer`);
  return { ok: true, value: s };
}

// An optional, nullable string: absent → not updated; present → trimmed and
// capped, mapped to null when empty (matches the nullable DB columns).
function nullableString(
  raw: Record<string, unknown>,
  key: string,
  max: number,
  label: string,
): InputResult<string | null | undefined> {
  if (!(key in raw)) return { ok: true, value: undefined };
  if (raw[key] === null) return { ok: true, value: null };
  const s = (typeof raw[key] === 'string' ? (raw[key] as string) : '').trim();
  if (s.length > max)
    return fail(`${label} must be ${max} characters or fewer`);
  return { ok: true, value: s === '' ? null : s };
}

/**
 * The Association Calendar entry a meeting or an election is (#739): Google's
 * entry id as the picker offered it, or null to clear the link. Only its
 * length is checked: Google owns the entry, and the id the public feed derives
 * for an imported event need not look like the Calendar API's.
 */
function calendarEntryIdField(
  raw: Record<string, unknown>,
): InputResult<string | null | undefined> {
  return nullableString(
    raw,
    'calendarEntryId',
    INPUT_LIMITS.calendarEntryId,
    'calendarEntryId',
  );
}

function statusField(
  raw: Record<string, unknown>,
  key: string,
): InputResult<'active' | 'inactive' | undefined> {
  if (!(key in raw)) return { ok: true, value: undefined };
  const v = raw[key];
  if (v !== 'active' && v !== 'inactive')
    return fail('status must be active or inactive');
  return { ok: true, value: v };
}

function visibilityField(
  raw: Record<string, unknown>,
  key: string,
): InputResult<Visibility | undefined> {
  if (!(key in raw)) return { ok: true, value: undefined };
  const v = raw[key];
  if (v !== 'public' && v !== 'homeowner' && v !== 'board')
    return fail('visibility must be public, homeowner, or board');
  return { ok: true, value: v };
}

/** Required enum field. Absent on create fails; absent on patch is skipped. */
function enumField<T extends string>(
  raw: Record<string, unknown>,
  key: string,
  allowed: readonly T[],
  mode: WriteMode,
): InputResult<T | undefined> {
  if (!(key in raw))
    return mode === 'create'
      ? fail(`${key} is required`)
      : { ok: true, value: undefined };
  const v = raw[key];
  if (typeof v !== 'string' || !allowed.includes(v as T))
    return fail(`${key} must be one of: ${allowed.join(', ')}`);
  return { ok: true, value: v as T };
}

const VISIBILITIES: readonly Visibility[] = ['public', 'homeowner', 'board'];

/**
 * Optional enum a draft may leave blank: absent → undefined (not updated);
 * null or a blank string → null; anything else must be one of `allowed`.
 */
function blankableEnum<T extends string>(
  raw: Record<string, unknown>,
  key: string,
  allowed: readonly T[],
): InputResult<T | null | undefined> {
  if (!(key in raw)) return { ok: true, value: undefined };
  const v = raw[key];
  if (v === null || v === '') return { ok: true, value: null };
  if (typeof v !== 'string' || !allowed.includes(v as T))
    return fail(`${key} must be one of: ${allowed.join(', ')}`);
  return { ok: true, value: v as T };
}

/** Non-negative integer, or undefined when absent. Explicit null clears it. */
function nonNegativeInt(
  raw: Record<string, unknown>,
  key: string,
): InputResult<number | null | undefined> {
  if (!(key in raw)) return { ok: true, value: undefined };
  if (raw[key] === null) return { ok: true, value: null };
  const n = raw[key];
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 0)
    return fail(`${key} must be a non-negative whole number`);
  return { ok: true, value: n };
}

/**
 * Validates a non-blank ISO date string: YYYY-MM-DD shape and a real
 * calendar date, checked by round-tripping through `Date` (so
 * `2026-02-31` is rejected, not silently normalized to March 3rd).
 * Exported so callers outside the declarative `normalize*Input` path can
 * share this exact check instead of duplicating it — notably the
 * resolutions route's `adopt`/`supersede` transitions, which read
 * `effectiveDate` as a transition argument via `stringField` rather than
 * a general field write, so they never pass through `isoDate` below. This
 * module stays pure (no server-only imports) so it can also be unit
 * tested and used from client code.
 */
export function isoDateOrError(s: string, label: string): InputResult<string> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s))
    return fail(`${label} must be YYYY-MM-DD`);
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s)
    return fail(`${label} is not a valid calendar date`);
  return { ok: true, value: s };
}

function isoDate(
  raw: Record<string, unknown>,
  key: string,
  label: string,
  mode: WriteMode,
): InputResult<string | undefined> {
  if (!(key in raw))
    return mode === 'create'
      ? fail(`${label} is required`)
      : { ok: true, value: undefined };
  const s = (typeof raw[key] === 'string' ? (raw[key] as string) : '').trim();
  if (!s) return fail(`${label} is required`);
  return isoDateOrError(s, label);
}

/** Optional ISO date. Absent → undefined; explicit null or blank → null. */
function nullableIsoDate(
  raw: Record<string, unknown>,
  key: string,
  label: string,
): InputResult<string | null | undefined> {
  if (!(key in raw)) return { ok: true, value: undefined };
  if (raw[key] === null) return { ok: true, value: null };
  const s = (typeof raw[key] === 'string' ? (raw[key] as string) : '').trim();
  if (!s) return { ok: true, value: null };
  return isoDateOrError(s, label);
}

/**
 * Term ranges are validated in two places — the normalizer when a write
 * carries both ends, and the PATCH route after merging one end with the
 * stored row — so the rule lives in one exported function.
 * ISO YYYY-MM-DD strings compare correctly with `<`.
 */
export function termRangeError(
  start: string,
  end: string | null,
): string | null {
  if (end === null) return null;
  return end < start ? 'termEnd must not be before termStart' : null;
}

export function normalizeAnnouncementInput(
  raw: unknown,
  mode: WriteMode,
): InputResult<AnnouncementInput> {
  // Only the title is required (#729): a draft may leave the rest blank, and a
  // blank is stored as null, never a default. Publishing needs every field,
  // which the table's CHECK holds and the route reports as a 400.
  const r = asRecord(raw);
  const out: AnnouncementInput = {};
  const title = coreString(r, 'title', INPUT_LIMITS.title, 'title', mode);
  if (!title.ok) return title;
  if (title.value !== undefined) out.title = title.value;
  const body = nullableString(r, 'body', INPUT_LIMITS.body, 'body');
  if (!body.ok) return body;
  if (body.value !== undefined) out.body = body.value;
  if ('pinned' in r) {
    if (typeof r.pinned !== 'boolean') return fail('pinned must be a boolean');
    out.pinned = r.pinned;
  }
  const visibility = blankableEnum(r, 'visibility', VISIBILITIES);
  if (!visibility.ok) return visibility;
  if (visibility.value !== undefined) out.visibility = visibility.value;
  const category = blankableEnum(r, 'category', ANNOUNCEMENT_CATEGORY_KEYS);
  if (!category.ok) return category;
  if (category.value !== undefined) out.category = category.value;
  return { ok: true, value: out };
}

export function normalizePropertyInput(
  raw: unknown,
  mode: WriteMode,
): InputResult<PropertyInput> {
  const r = asRecord(raw);
  const out: PropertyInput = {};
  const address = coreString(
    r,
    'address',
    INPUT_LIMITS.address,
    'address',
    mode,
  );
  if (!address.ok) return address;
  if (address.value !== undefined) out.address = address.value;
  const unit = nullableString(r, 'unit', INPUT_LIMITS.unit, 'unit');
  if (!unit.ok) return unit;
  if (unit.value !== undefined) out.unit = unit.value;
  const notes = nullableString(r, 'notes', INPUT_LIMITS.notes, 'notes');
  if (!notes.ok) return notes;
  if (notes.value !== undefined) out.notes = notes.value;
  const status = statusField(r, 'status');
  if (!status.ok) return status;
  if (status.value !== undefined) out.status = status.value;
  const voteWeight = normalizeVoteWeight(raw);
  if (!voteWeight.ok) return voteWeight;
  if (voteWeight.value !== undefined) out.voteWeight = voteWeight.value;
  return { ok: true, value: out };
}

export type MeetingBody = 'board' | 'member';
export type MeetingKind = 'regular' | 'special' | 'annual';
export type MeetingStatus = 'draft' | 'approved';
/**
 * Where a meeting stands on its page (ADR 0031), counted by Association Day
 * with the start time ignored: Upcoming through the end of its date, Held from
 * the next day until its minutes are approved, then Minutes approved.
 */
export type MeetingState = 'upcoming' | 'held' | 'approved';
export type MotionOutcome = 'passed' | 'failed' | 'withdrawn' | 'tabled';
export type MotionVotingState = 'none' | 'open' | 'closed';

export interface EligibilityTotals {
  eligibleCount: number;
  eligibleWeight: number;
  eligibilityFrozen: boolean;
}
export type VoteChoice = 'yes' | 'no' | 'abstain' | 'recused' | 'absent';

export const MEETING_BODIES = ['board', 'member'] as const;
export const MEETING_KINDS = ['regular', 'special', 'annual'] as const;

/**
 * The fixed role a Meeting Attachment plays (#731, spec #715). Minutes belong
 * to the Meeting Record and show only once approved; the others are part of
 * the Meeting Notice and show in every state. The `meeting_documents` CHECK
 * (migration 0051) holds the same four values.
 */
export const MEETING_ATTACHMENT_ROLES = [
  'agenda',
  'minutes',
  'treasurers_report',
  'supporting',
] as const;
export type MeetingAttachmentRole = (typeof MEETING_ATTACHMENT_ROLES)[number];
export const MEETING_ATTACHMENT_ROLE_LABELS: Record<
  MeetingAttachmentRole,
  string
> = {
  agenda: 'Agenda',
  minutes: 'Minutes',
  treasurers_report: 'Treasurer’s report',
  supporting: 'Supporting document',
};

/** One library document attached to a meeting, in the meeting's order. */
export interface MeetingAttachment {
  documentId: string;
  title: string;
  /**
   * The document's stored content type, which names its file type (#733).
   * The reads always carry it; the meeting editor's newly attached rows,
   * which it never renders as links, leave it out.
   */
  contentType?: string;
  role: MeetingAttachmentRole;
  /**
   * Its place in the order the board set, across every role. The notice and
   * the record read their halves separately, so the page merges them by this.
   */
  position: number;
}

/** What the meeting editor sends: the whole set, in order. */
export interface MeetingAttachmentInput {
  documentId: string;
  role: MeetingAttachmentRole;
}
export const MOTION_OUTCOMES = [
  'passed',
  'failed',
  'withdrawn',
  'tabled',
] as const;
export const VOTE_CHOICES = [
  'yes',
  'no',
  'abstain',
  'recused',
  'absent',
] as const;

export interface Tally {
  yes: number;
  no: number;
  abstain: number;
  recused: number;
  absent: number;
  /** False when no roll call was entered — never render a 0–0 tally instead. */
  recorded: boolean;
}

export interface VoteRow {
  personId: string;
  fullName: string;
  choice: VoteChoice;
}
export interface AttendanceRow {
  personId: string;
  fullName: string;
  present: boolean;
}

export type MemberVoteChoice = 'yes' | 'no' | 'abstain';
export const MEMBER_VOTE_CHOICES = ['yes', 'no', 'abstain'] as const;

export interface MemberAttendanceRow {
  propertyId: string;
  address: string;
  present: boolean;
  weight: number;
  representedByName: string | null;
  viaProxy: boolean;
  /** Board-only. Null on every public read — same contract as ElectionDetail.ballots. */
  proxyId: string | null;
}

export interface MemberVoteRow {
  propertyId: string;
  address: string;
  choice: MemberVoteChoice;
  weight: number;
  castByName: string | null;
  viaProxy: boolean;
  /** Board-only. Null on every public read — same contract as ElectionDetail.ballots. */
  proxyId: string | null;
}

export interface MotionDetail {
  id: string;
  sequence: number;
  text: string;
  votingState: MotionVotingState;
  moverName: string | null;
  secondName: string | null;
  outcome: MotionOutcome;
  eligibleCount: number;
  eligibleWeight: number;
  eligibilityFrozen: boolean;
  tally: Tally;
  /** Board roll call. Populated when the parent meeting's body is 'board'. */
  votes: VoteRow[];
  /** Per-property votes. Populated when the parent meeting's body is 'member'. */
  memberVotes: MemberVoteRow[];
  /** Weighted tally over memberVotes; `recorded` false when none exist. */
  memberTally: Tally;
}
export interface MeetingSummary {
  id: string;
  body: MeetingBody;
  kind: MeetingKind;
  date: string;
  title: string;
  status: MeetingStatus;
  visibility: Visibility;
  motionCount: number;
}
export interface MeetingDetail extends MeetingSummary {
  startTime: string | null;
  location: string | null;
  summaryMd: string | null;
  agenda: string | null;
  /**
   * The Association Calendar entry the meeting is linked to (#739). Board-only:
   * null on every public read.
   */
  calendarEntryId: string | null;
  /**
   * The meeting's attachments, in order. The board read lists every one. The
   * public record read lists only the Minutes attachment, and only when the
   * caller may read its document; the Meeting Notice carries the rest.
   */
  attachments: MeetingAttachment[];
  quorumRequired: number | null;
  attendance: AttendanceRow[];
  memberAttendance: MemberAttendanceRow[];
  /**
   * Summed vote_weight of every ACTIVE property, the denominator for member
   * quorum. Computed unconditionally — the same aggregate regardless of
   * `body` — so it is populated (non-zero, given any active roster) on a
   * board meeting too. It is meaningful only for member meetings; consumers
   * must gate display on `body === 'member'`, never on this value being
   * zero or non-zero.
   */
  totalActiveWeight: number;
  motions: MotionDetail[];
}

/**
 * One row of the public `/meetings` list (ADR 0031): every meeting at the
 * caller's tier, whatever its status. `motionCount` belongs to the Meeting
 * Record, so it is null until the minutes are approved.
 */
export interface MeetingListItem {
  id: string;
  body: MeetingBody;
  kind: MeetingKind;
  date: string;
  title: string;
  state: MeetingState;
  motionCount: number | null;
}

/** A meeting that previous or next links to: one that renders for the caller. */
export interface MeetingNeighbor {
  id: string;
  date: string;
}

/**
 * A meeting's Meeting Notice (ADR 0031): what its page shows in every state,
 * at the meeting's tier. It carries nothing from the Meeting Record (summary,
 * motions, votes, attendance, minutes), which the record read returns only
 * once the minutes are approved.
 */
export interface MeetingNotice {
  id: string;
  body: MeetingBody;
  kind: MeetingKind;
  date: string;
  title: string;
  startTime: string | null;
  location: string | null;
  agenda: string | null;
  /**
   * The non-Minutes attachments, in order, each only when the caller may read
   * its document. One they can't read is left out, never shown locked.
   */
  attachments: MeetingAttachment[];
  state: MeetingState;
  /** The Association Day the minutes were approved, for the details card. */
  minutesApprovedOn: string | null;
  /** The meeting whose motion approved the minutes, when it renders for the caller. */
  approvingMeeting: MeetingNeighbor | null;
  previous: MeetingNeighbor | null;
  next: MeetingNeighbor | null;
}

/**
 * One motion as the flat archive-wide list returns it
 * (`GET /api/admin/meetings?motions=all`).
 *
 * Deliberately NOT a `MotionDetail`: the pickers this serves need only enough
 * to label an option and submit its id, and the full detail shape carries the
 * mover/second identities and roll-call rows that a `<select>` has no use for.
 * `date` is the parent meeting's, denormalized onto the row so the caller does
 * not have to fetch the meeting list to render a label.
 */
export interface MotionOption {
  id: string;
  meetingId: string;
  date: string;
  sequence: number;
  text: string;
}

export interface MeetingInput {
  body?: MeetingBody;
  kind?: MeetingKind;
  date?: string;
  title?: string;
  startTime?: string | null;
  location?: string | null;
  summaryMd?: string | null;
  agenda?: string | null;
  /** The whole attachment set, in order; omitted on an edit, left as it is. */
  attachments?: MeetingAttachmentInput[];
  quorumRequired?: number | null;
  visibility?: Visibility;
  /** The Association Calendar entry the meeting is (#739); null clears it. */
  calendarEntryId?: string | null;
}
export interface MotionInput {
  meetingId?: string;
  text?: string;
  moverPersonId?: string | null;
  secondPersonId?: string | null;
  outcome?: MotionOutcome;
}

export type ResolutionStatus = 'draft' | 'in_force' | 'superseded' | 'repealed';
export const RESOLUTION_STATUSES = [
  'draft',
  'in_force',
  'superseded',
  'repealed',
] as const;

export interface ResolutionSummary {
  id: string;
  number: string;
  title: string;
  status: ResolutionStatus;
  visibility: Visibility;
  effectiveDate: string | null;
}

/**
 * A predecessor/successor link in a resolution's supersession chain. `visible`
 * is false when the linked resolution is out of the viewer's tier: the public
 * page still needs to render "an earlier resolution" so the chain doesn't read
 * as shorter than it is, but must not leak the hidden record's identity, so
 * `id`/`number`/`title` are null in that case rather than the link being
 * omitted.
 */
export interface ResolutionChainLink {
  id: string | null;
  number: string | null;
  title: string | null;
  visible: boolean;
}

export interface ResolutionDetail extends ResolutionSummary {
  bodyMd: string;
  adoptedByMotionId: string | null;
  supersedesId: string | null;
  supersededByNumber: string | null;
  chain: ResolutionChainLink[];
}

export interface ResolutionInput {
  number?: string;
  title?: string;
  bodyMd?: string;
  effectiveDate?: string | null;
  visibility?: Visibility;
}

/**
 * Derive a tally from a roll call. Weight defaults to 1, so board votes (which
 * carry none) count exactly as before, while member votes sum their per-property
 * weight. There is deliberately no unweighted mode — SUM(weight) equals
 * COUNT(*) when every weight is 1.
 *
 * `recorded` tracks whether any roll call exists at all, independent of the
 * weights: a zero-weight vote was still cast, and a motion with no roll call
 * must never render as a 0–0 tally.
 */
export function tallyVotes(
  votes: { choice: VoteChoice; weight?: number }[],
): Tally {
  const t: Tally = {
    yes: 0,
    no: 0,
    abstain: 0,
    recused: 0,
    absent: 0,
    recorded: votes.length > 0,
  };
  for (const v of votes) t[v.choice] += v.weight ?? 1;
  return t;
}

/**
 * A meeting's whole attachment set, in order (#731). The two rules the
 * `meeting_documents` table enforces are checked here too, so the board gets a
 * readable 400 instead of a constraint error: a document attaches at most
 * once, and there is at most one Minutes attachment. Whether each document
 * exists is the route's check, against the database.
 */
function meetingAttachmentsField(
  raw: unknown,
): InputResult<MeetingAttachmentInput[]> {
  if (!Array.isArray(raw)) return fail('attachments must be an array');
  if (raw.length > INPUT_LIMITS.meetingAttachments)
    return fail(
      `A meeting can have at most ${INPUT_LIMITS.meetingAttachments} attachments`,
    );
  const out: MeetingAttachmentInput[] = [];
  const seen = new Set<string>();
  let minutes = 0;
  for (const item of raw) {
    const record = asRecord(item);
    const documentId = record.documentId;
    if (
      typeof documentId !== 'string' ||
      documentId.trim() === '' ||
      documentId.length > INPUT_LIMITS.propertyId
    )
      return fail('Each attachment needs a documentId');
    const role = record.role;
    if (
      typeof role !== 'string' ||
      !(MEETING_ATTACHMENT_ROLES as readonly string[]).includes(role)
    )
      return fail(
        `attachments role must be one of ${MEETING_ATTACHMENT_ROLES.join(', ')}`,
      );
    if (seen.has(documentId))
      return fail('A document can be attached to a meeting only once');
    seen.add(documentId);
    if (role === 'minutes' && ++minutes > 1)
      return fail('A meeting can have only one Minutes attachment');
    out.push({ documentId, role: role as MeetingAttachmentRole });
  }
  return { ok: true, value: out };
}

export function normalizeMeetingInput(
  raw: unknown,
  mode: WriteMode,
): InputResult<MeetingInput> {
  const r = asRecord(raw);
  const out: MeetingInput = {};
  // Status is transition-only: approve/unapprove are explicit actions so the
  // approval provenance columns are always written together with the flip.
  if ('status' in r)
    return fail('status is not editable — use the approve or unapprove action');

  // Body decides which voter model applies — board roll-call vs per-property
  // weighted. Changing it on a meeting that already has attendance or votes
  // recorded produces an incoherent record, so it is fixed at creation.
  if (mode === 'patch' && 'body' in r)
    return fail(
      'body is not editable — create the meeting again with the right body',
    );

  const body = enumField(r, 'body', MEETING_BODIES, mode);
  if (!body.ok) return body;
  if (body.value !== undefined) out.body = body.value;

  const kind = enumField(r, 'kind', MEETING_KINDS, mode);
  if (!kind.ok) return kind;
  if (kind.value !== undefined) out.kind = kind.value;

  const date = isoDate(r, 'date', 'date', mode);
  if (!date.ok) return date;
  if (date.value !== undefined) out.date = date.value;

  const title = coreString(r, 'title', INPUT_LIMITS.title, 'title', mode);
  if (!title.ok) return title;
  if (title.value !== undefined) out.title = title.value;

  const startTime = nullableString(r, 'startTime', 20, 'startTime');
  if (!startTime.ok) return startTime;
  if (startTime.value !== undefined) out.startTime = startTime.value;

  const location = nullableString(
    r,
    'location',
    INPUT_LIMITS.meetingLocation,
    'location',
  );
  if (!location.ok) return location;
  if (location.value !== undefined) out.location = location.value;

  const summaryMd = nullableString(
    r,
    'summaryMd',
    INPUT_LIMITS.summaryMd,
    'summaryMd',
  );
  if (!summaryMd.ok) return summaryMd;
  if (summaryMd.value !== undefined) out.summaryMd = summaryMd.value;

  // Part of the Meeting Notice (ADR 0031), live at the meeting's tier on save.
  const agenda = nullableString(
    r,
    'agenda',
    INPUT_LIMITS.meetingAgenda,
    'agenda',
  );
  if (!agenda.ok) return agenda;
  if (agenda.value !== undefined) out.agenda = agenda.value;

  if ('attachments' in r) {
    const attachments = meetingAttachmentsField(r.attachments);
    if (!attachments.ok) return attachments;
    out.attachments = attachments.value;
  }

  const quorum = nonNegativeInt(r, 'quorumRequired');
  if (!quorum.ok) return quorum;
  if (quorum.value !== undefined) out.quorumRequired = quorum.value;

  const visibility = visibilityField(r, 'visibility');
  if (!visibility.ok) return visibility;
  if (visibility.value !== undefined) out.visibility = visibility.value;

  const calendarEntryId = calendarEntryIdField(r);
  if (!calendarEntryId.ok) return calendarEntryId;
  if (calendarEntryId.value !== undefined)
    out.calendarEntryId = calendarEntryId.value;

  return { ok: true, value: out };
}

export function normalizeMotionInput(
  raw: unknown,
  mode: WriteMode,
): InputResult<MotionInput> {
  const r = asRecord(raw);
  const out: MotionInput = {};
  // The server assigns sequence as max + 1 on create; there is no reorder
  // action, so a gap left by deleting a motion (e.g. 1, 3 after deleting 2)
  // is not backfilled. Accepting sequence here would let a client create
  // duplicate positions, so it stays server-only.
  if ('sequence' in r)
    return fail('sequence is not editable — the server assigns it');

  const meetingId = coreString(
    r,
    'meetingId',
    INPUT_LIMITS.propertyId,
    'meetingId',
    mode,
  );
  if (!meetingId.ok) return meetingId;
  if (meetingId.value !== undefined) out.meetingId = meetingId.value;

  const text = coreString(r, 'text', INPUT_LIMITS.motionText, 'text', mode);
  if (!text.ok) return text;
  if (text.value !== undefined) out.text = text.value;

  const mover = nullableString(
    r,
    'moverPersonId',
    INPUT_LIMITS.propertyId,
    'moverPersonId',
  );
  if (!mover.ok) return mover;
  if (mover.value !== undefined) out.moverPersonId = mover.value;

  const second = nullableString(
    r,
    'secondPersonId',
    INPUT_LIMITS.propertyId,
    'secondPersonId',
  );
  if (!second.ok) return second;
  if (second.value !== undefined) out.secondPersonId = second.value;

  const outcome = enumField(r, 'outcome', MOTION_OUTCOMES, mode);
  if (!outcome.ok) return outcome;
  if (outcome.value !== undefined) out.outcome = outcome.value;

  return { ok: true, value: out };
}

export function normalizeResolutionInput(
  raw: unknown,
  mode: WriteMode,
): InputResult<ResolutionInput> {
  const r = asRecord(raw);
  const out: ResolutionInput = {};
  // Status and the two relationship columns are transition-only: `adopt`,
  // `supersede`, and `repeal` maintain them together with their preconditions
  // and their batched multi-row writes. If a plain PATCH could set any of
  // them, every chain invariant becomes bypassable — you could mark a row
  // superseded with no successor, or point two rows at one predecessor.
  if ('status' in r)
    return fail('status is not editable — use adopt, supersede, or repeal');
  if ('supersedesId' in r)
    return fail('supersedesId is not editable — use the supersede action');
  if ('adoptedByMotionId' in r)
    return fail('adoptedByMotionId is not editable — use the adopt action');

  const number = coreString(
    r,
    'number',
    INPUT_LIMITS.resolutionNumber,
    'number',
    mode,
  );
  if (!number.ok) return number;
  if (number.value !== undefined) out.number = number.value;

  const title = coreString(r, 'title', INPUT_LIMITS.title, 'title', mode);
  if (!title.ok) return title;
  if (title.value !== undefined) out.title = title.value;

  const bodyMd = coreString(
    r,
    'bodyMd',
    INPUT_LIMITS.resolutionBody,
    'bodyMd',
    mode,
  );
  if (!bodyMd.ok) return bodyMd;
  if (bodyMd.value !== undefined) out.bodyMd = bodyMd.value;

  const effectiveDate = nullableIsoDate(r, 'effectiveDate', 'effectiveDate');
  if (!effectiveDate.ok) return effectiveDate;
  if (effectiveDate.value !== undefined)
    out.effectiveDate = effectiveDate.value;

  const visibility = visibilityField(r, 'visibility');
  if (!visibility.ok) return visibility;
  if (visibility.value !== undefined) out.visibility = visibility.value;

  return { ok: true, value: out };
}

export type ElectionStatus = 'draft' | 'open' | 'closed' | 'certified' | 'void';
export type ElectionSource = 'recorded' | 'conducted';
export const ELECTION_STATUSES = [
  'draft',
  'open',
  'closed',
  'certified',
  'void',
] as const;
export const ELECTION_SOURCES = ['recorded', 'conducted'] as const;

export interface CandidateSummary {
  id: string;
  fullName: string;
  /** The roster Person this candidate is, when one is recorded. Repointed from
   * the retired `board_people` identity by #248. */
  personId: string | null;
  statementMd: string | null;
  sequence: number;
  votes: number | null;
  won: boolean;
  withdrawn: boolean;
}

export interface ElectionSummary {
  id: string;
  meetingId: string | null;
  title: string;
  seats: number;
  electionDate: string;
  source: ElectionSource;
  status: ElectionStatus;
  visibility: Visibility;
}

export interface ElectionTurnout {
  ballotsCast: number;
  weightCast: number;
  /** COUNT of properties eligible when voting opened, or ACTIVE properties before then. */
  eligibleCount: number;
  /** Frozen eligible weight, or current ACTIVE vote weight before voting opens. */
  eligibleWeight: number;
  eligibilityFrozen: boolean;
}

export interface ElectionEligibleProperty {
  propertyId: string;
  address: string;
  weight: number;
}

export interface ElectionDetail extends ElectionSummary {
  candidates: CandidateSummary[];
  turnout: ElectionTurnout;
  /** Board-only. Null on every public read. */
  eligibleProperties: ElectionEligibleProperty[] | null;
  /** Board-only. Null on every public read — see Task 3. */
  ballots: BallotRow[] | null;
  /**
   * The Association Calendar entry the election is linked to (#739).
   * Board-only: null on every public read.
   */
  calendarEntryId: string | null;
}

export interface BallotRow {
  propertyId: string;
  address: string;
  weight: number;
  viaProxy: boolean;
  castByPersonId: string | null;
  proxyId: string | null;
}

/** A roster Person who may act for a lot — see server/roster/authority.ts. */
export interface VotingPersonOption {
  id: string;
  fullName: string;
}

export interface VotingProxyOption {
  id: string;
  holderName: string;
  grantingAddress: string;
}

export interface VotingLot {
  propertyId: string;
  address: string;
  /** The plat's lot number, to name the lot on its ballot (#726). */
  platLotNumber: string | null;
  weight: number;
  hasCast: boolean;
  personOptions: VotingPersonOption[];
  proxyOptions: VotingProxyOption[];
}

export interface OpenElectionVotingItem {
  kind: 'election';
  id: string;
  title: string;
  date: string;
  seats: number;
  candidates: { id: string; fullName: string; statementMd: string | null }[];
  lots: VotingLot[];
}

export interface OpenMotionVotingItem {
  kind: 'motion';
  id: string;
  text: string;
  meetingId: string;
  meetingTitle: string;
  meetingDate: string;
  lots: VotingLot[];
}

export type OpenVotingItem = OpenElectionVotingItem | OpenMotionVotingItem;

export interface CastBallotInput {
  action: 'castBallot';
  electionId: string;
  propertyId: string;
  candidateIds: string[];
  castByPersonId: string | null;
  proxyId: string | null;
}

export interface CastMotionVoteInput {
  action: 'castMotionVote';
  motionId: string;
  propertyId: string;
  choice: 'yes' | 'no' | 'abstain';
  castByPersonId: string | null;
  proxyId: string | null;
}

export type VoteAction = CastBallotInput | CastMotionVoteInput;
export type VoteWriteResult =
  { ok: true } | { ok: false; status: 400 | 403 | 404 | 409; message: string };

export interface ElectionInput {
  title?: string;
  seats?: number;
  electionDate?: string;
  meetingId?: string | null;
  visibility?: Visibility;
  source?: ElectionSource;
  /** The Association Calendar entry the election is (#739); null clears it. */
  calendarEntryId?: string | null;
}

export interface CandidateInput {
  fullName?: string;
  personId?: string | null;
  statementMd?: string | null;
  withdrawn?: boolean;
}

/** Required, positive integer seat count. Absent → required on create. */
function seatsField(
  raw: Record<string, unknown>,
  mode: WriteMode,
): InputResult<number | undefined> {
  if (!('seats' in raw))
    return mode === 'create'
      ? fail('seats is required')
      : { ok: true, value: undefined };
  const v = raw.seats;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1)
    return fail('seats must be at least 1');
  return { ok: true, value: v };
}

export function normalizeElectionInput(
  raw: unknown,
  mode: WriteMode,
): InputResult<ElectionInput> {
  const r = asRecord(raw);
  const out: ElectionInput = {};
  // Status is transition-only: close/certify/uncertify/void maintain it
  // together with their preconditions and batched writes.
  if ('status' in r)
    return fail(
      'status is not editable — use close, certify, uncertify, or void',
    );
  // Create-immutable. Every lifecycle guard tests `source`; if it were
  // patchable, flipping it would bypass the conducted-election boundary.
  if (mode === 'patch' && 'source' in r)
    return fail(
      'source is not editable — it is fixed when the election is created',
    );
  if (mode === 'create' && 'source' in r) {
    const source = enumField(r, 'source', ELECTION_SOURCES, 'create');
    if (!source.ok) return source;
    out.source = source.value;
  }
  if ('certifiedAt' in r || 'certifiedBy' in r)
    return fail(
      'certification provenance is not editable — use certify or uncertify',
    );

  const title = coreString(
    r,
    'title',
    INPUT_LIMITS.electionTitle,
    'title',
    mode,
  );
  if (!title.ok) return title;
  if (title.value !== undefined) out.title = title.value;

  const seats = seatsField(r, mode);
  if (!seats.ok) return seats;
  if (seats.value !== undefined) out.seats = seats.value;

  const electionDate = isoDate(r, 'electionDate', 'electionDate', mode);
  if (!electionDate.ok) return electionDate;
  if (electionDate.value !== undefined) out.electionDate = electionDate.value;

  const meetingId = nullableString(
    r,
    'meetingId',
    INPUT_LIMITS.propertyId,
    'meetingId',
  );
  if (!meetingId.ok) return meetingId;
  if (meetingId.value !== undefined) out.meetingId = meetingId.value;

  const visibility = visibilityField(r, 'visibility');
  if (!visibility.ok) return visibility;
  if (visibility.value !== undefined) out.visibility = visibility.value;

  const calendarEntryId = calendarEntryIdField(r);
  if (!calendarEntryId.ok) return calendarEntryId;
  if (calendarEntryId.value !== undefined)
    out.calendarEntryId = calendarEntryId.value;

  return { ok: true, value: out };
}

export function normalizeCandidateInput(
  raw: unknown,
  mode: WriteMode,
): InputResult<CandidateInput> {
  const r = asRecord(raw);
  const out: CandidateInput = {};
  if ('votes' in r)
    return fail('votes is not editable here — use the setTallies action');
  if ('won' in r)
    return fail('won is not editable — it is written by the certify action');
  // Server-assigned as MAX(sequence)+1 within the election, and
  // candidates_election_sequence_unq is a UNIQUE index — a client-supplied
  // value could collide with an existing candidate and surface as a raw D1
  // error instead of a readable one. Reordering would need a whole-set
  // rewrite in one batch, which this PR doesn't need. Motions resolved the
  // identical tension the same way (see normalizeMotionInput).
  if ('sequence' in r)
    return fail(
      'sequence is not editable — it is assigned when the candidate is added',
    );

  const fullName = coreString(
    r,
    'fullName',
    INPUT_LIMITS.fullName,
    'fullName',
    mode,
  );
  if (!fullName.ok) return fullName;
  if (fullName.value !== undefined) out.fullName = fullName.value;

  const personId = nullableString(
    r,
    'personId',
    INPUT_LIMITS.personId,
    'personId',
  );
  if (!personId.ok) return personId;
  if (personId.value !== undefined) out.personId = personId.value;

  const statementMd = nullableString(
    r,
    'statementMd',
    INPUT_LIMITS.candidateStatement,
    'statementMd',
  );
  if (!statementMd.ok) return statementMd;
  if (statementMd.value !== undefined) out.statementMd = statementMd.value;

  if ('withdrawn' in r) {
    if (typeof r.withdrawn !== 'boolean')
      return fail('withdrawn must be a boolean');
    out.withdrawn = r.withdrawn;
  }

  return { ok: true, value: out };
}

/**
 * Vote weight on a property. Positive integer only — zero is rejected because
 * a property that should not vote belongs at status 'inactive', not weight 0,
 * and a silent zero would distort quorum denominators without appearing in any
 * list. Absent means "leave unchanged"; null is refused because the column is
 * NOT NULL with a default and has no cleared state.
 */
export function normalizeVoteWeight(
  raw: unknown,
): InputResult<number | undefined> {
  const r = asRecord(raw);
  if (!('voteWeight' in r)) return { ok: true, value: undefined };
  const v = r.voteWeight;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1)
    return fail('voteWeight must be a whole number of 1 or more');
  return { ok: true, value: v };
}

// --- Proxies (paper proxy assignments recorded against a meeting or an
// election) ---------------------------------------------------------------
//
// Grantor and holder are roster Persons (#248 part 2, migration 0029). They
// referenced the legacy `owners` table until then, which is why the fields
// read `*PersonId` rather than `*OwnerId`.

export interface ProxyDetail {
  id: string;
  propertyId: string;
  address: string;
  grantorPersonId: string;
  grantorName: string;
  holderName: string;
  holderPersonId: string | null;
  holderPersonName: string | null;
  meetingId: string | null;
  electionId: string | null;
}

export interface ProxyInput {
  propertyId?: string;
  grantorPersonId?: string;
  holderName?: string;
  holderPersonId?: string | null;
  meetingId?: string | null;
  electionId?: string | null;
}

export function normalizeProxyInput(
  raw: unknown,
  mode: WriteMode,
): InputResult<ProxyInput> {
  const r = asRecord(raw);
  const out: ProxyInput = {};

  if (mode === 'patch') {
    // Moving a proxy to another occasion or another lot is not an edit — it
    // is a different proxy. Rejected on key presence, the same rule
    // normalizeResolutionInput applies to transition-only fields.
    if ('meetingId' in r || 'electionId' in r)
      return fail(
        'scope is not editable — delete this proxy and record a new one',
      );
    if ('propertyId' in r)
      return fail(
        'propertyId is not editable — delete this proxy and record a new one',
      );
  }

  if (mode === 'create') {
    const propertyId = coreString(
      r,
      'propertyId',
      INPUT_LIMITS.propertyId,
      'propertyId',
      'create',
    );
    if (!propertyId.ok) return propertyId;
    out.propertyId = propertyId.value;

    const meetingId = nullableString(
      r,
      'meetingId',
      INPUT_LIMITS.propertyId,
      'meetingId',
    );
    if (!meetingId.ok) return meetingId;
    if (meetingId.value !== undefined) out.meetingId = meetingId.value;

    const electionId = nullableString(
      r,
      'electionId',
      INPUT_LIMITS.propertyId,
      'electionId',
    );
    if (!electionId.ok) return electionId;
    if (electionId.value !== undefined) out.electionId = electionId.value;

    // Exactly one occasion — checked here so the route can return a readable
    // 400 before the schema CHECK ever fires.
    if ((out.meetingId != null) === (out.electionId != null))
      return fail('Exactly one of meetingId or electionId is required');
  }

  const grantorPersonId = coreString(
    r,
    'grantorPersonId',
    INPUT_LIMITS.propertyId,
    'grantorPersonId',
    mode,
  );
  if (!grantorPersonId.ok) return grantorPersonId;
  if (grantorPersonId.value !== undefined)
    out.grantorPersonId = grantorPersonId.value;

  const holderName = coreString(
    r,
    'holderName',
    INPUT_LIMITS.fullName,
    'holderName',
    mode,
  );
  if (!holderName.ok) return holderName;
  if (holderName.value !== undefined) out.holderName = holderName.value;

  const holderPersonId = nullableString(
    r,
    'holderPersonId',
    INPUT_LIMITS.propertyId,
    'holderPersonId',
  );
  if (!holderPersonId.ok) return holderPersonId;
  if (holderPersonId.value !== undefined)
    out.holderPersonId = holderPersonId.value;

  // A proxy to yourself is a data-entry error. When a patch changes only one
  // side, the route re-checks against the stored row (Task 5).
  if (
    out.grantorPersonId != null &&
    out.holderPersonId != null &&
    out.grantorPersonId === out.holderPersonId
  )
    return fail('grantorPersonId and holderPersonId cannot be the same person');

  return { ok: true, value: out };
}

// --- Homeowner-facing occasion and proxy reads (PR 7b) --------------------

/**
 * Minimal occasion metadata for the homeowner proxy-grant picker (PR 7b) and
 * later /vote (PR 7c): id, title, date, and (elections) seats — NEVER
 * summary_md, motions, attendance, tallies, or status. Exposing a not-yet-
 * approved meeting's scheduled existence at its own visibility tier is the
 * deliberate, ADR 0019-recorded narrowing of ADR 0014's drafts-are-admin-only
 * rule; exposing its content would be a violation of it.
 */
export interface UpcomingOccasion {
  kind: 'meeting' | 'election';
  id: string;
  title: string;
  date: string; // ISO YYYY-MM-DD
  seats: number | null; // elections only; null for meetings
}

/**
 * A site meeting or election as the Community Calendar shows it (#736):
 * scheduled existence only. Elections have no time or place of their own.
 */
export interface CalendarRecord {
  kind: 'meeting' | 'election';
  id: string;
  title: string;
  date: string; // ISO YYYY-MM-DD
  startTime: string | null;
  location: string | null;
  /** The Association Calendar entry the record is linked to (#739), or null. */
  calendarEntryId: string | null;
  /** A meeting with an agenda (#739); false for an election. */
  hasAgenda: boolean;
}

export interface MemberProxyDetail extends ProxyDetail {
  occasionTitle: string | null;
  occasionDate: string | null;
}

export interface MemberProxyLists {
  granted: MemberProxyDetail[];
  held: MemberProxyDetail[];
}

export interface MemberLot {
  id: string;
  address: string;
  unit: string | null;
  /** Persons currently holding Lot Authority — Ownership or Representation. */
  persons: { id: string; fullName: string }[];
}

// Tenant Access, the owner's view (ADR 0028, #294 slice 3). Read by
// `fetchMemberTenancies` and the `/tenants` island.

export interface MemberTenancy {
  id: string;
  tenantName: string;
  startDay: string;
  scheduledEndDay: string;
  status: 'current' | 'upcoming';
  /** The tenant's Person has a linked Account, so the Tenancy applies. */
  claimed: boolean;
}

export interface MemberOpenTenancyRequest {
  id: string;
  kind: 'new' | 'renewal';
  /** A renewal names the renewed Tenancy's tenant. */
  tenantName: string;
  channel: 'email' | 'sms' | null;
  /** Masked; null for a renewal, which names no contact. */
  contact: string | null;
  scheduledEndDay: string;
  renewsTenancyId: string | null;
  createdAt: number;
}

export interface MemberRefusedTenancyRequest {
  id: string;
  kind: 'new' | 'renewal';
  scheduledEndDay: string;
  decidedAt: number;
  refusalReason: string;
}

export interface MemberTenancyLot {
  lotId: string;
  address: string;
  tenancies: MemberTenancy[];
  openRequests: MemberOpenTenancyRequest[];
  refusedRequests: MemberRefusedTenancyRequest[];
}
