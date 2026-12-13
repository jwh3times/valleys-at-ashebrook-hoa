// Admin-only client helpers: the board's reads and writes against /api/admin/*.
import type {
  AdminAnnouncement,
  AnnouncementAction,
  AnnouncementCategory,
  Visibility,
  AdminDocumentItem,
  DuesSettings,
  SiteSettings,
  SiteGateKey,
  HeroPhoto,
  LotSummary,
  MemberUser,
  DuplicatesView,
  MeetingSummary,
  MeetingDetail,
  MeetingInput,
  MotionOption,
  MotionInput,
  VoteChoice,
  MemberVoteChoice,
  ResolutionDetail,
  ResolutionInput,
  ElectionDetail,
  ElectionInput,
  CandidateInput,
  ProxyDetail,
  ProxyInput,
  LotViolationDetail,
  LotRecordEventDetail,
  LotViolationCategory,
  LotRecordReasonCode,
  AdminDuesEntryDetail,
  DuesChargeCategory,
  DuesPaymentMethod,
  AdminPaymentSummary,
  AdminPaymentDetail,
  AdminOpenPaymentException,
  BoardPaymentResolution,
  PaymentStatus,
} from './types';
import {
  REPORT_PAGE_SIZE,
  type ReportDetail,
  type ReportPage,
} from './reports';
import {
  CITING_RECORD_PHRASE,
  type CitingRecordKind,
} from './document-citations';
import type { CalendarEntryOptions } from './calendar';
import type { FaqEntry, FaqInput } from './faq';

/**
 * Every admin request goes through here — reads as well as writes — so that a
 * failure surfaces the server's own message.
 *
 * The routes go to real trouble over those messages — "Proxy is in use
 * (attendance) — remove those records first", "Inactive lots cannot be
 * recorded present: …" — and 22 of the 63 hand-written error branches this
 * replaces threw `Delete failed: 409` instead, discarding the explanation
 * the board needed. The contract is now a property of the module rather
 * than something each caller remembers.
 *
 * `fallback` is used only when the response body is empty.
 */
async function adminRequest<T = void>(
  url: string,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  body?: unknown,
  fallback = 'Request failed',
): Promise<T> {
  // A GET is issued as `fetch(url)` with no init at all, matching what the
  // read helpers did before — the call shape is observable from tests.
  const res =
    method === 'GET'
      ? await fetch(url)
      : await fetch(url, {
          method,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body ?? {}),
        });
  if (!res.ok)
    throw new Error((await res.text()) || `${fallback}: ${res.status}`);
  // 204 is the norm for admin writes; only reads and creates carry a body.
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/**
 * Create-or-update: an id means PATCH with the id folded in, no id means
 * POST. Nine `save*` helpers were spelling this out identically.
 */
async function adminSave<T = void>(
  url: string,
  data: unknown,
  id: string | undefined,
  fallback = 'Save failed',
): Promise<T> {
  return adminRequest<T>(
    url,
    id ? 'PATCH' : 'POST',
    id ? { id, ...(data as object) } : data,
    fallback,
  );
}

// ---------- Lot records (ADR 0024, #291) ----------

/**
 * The board's Lot Record surface answers `404` for the whole namespace while
 * either feature flag is off, which is a normal state rather than a failure —
 * it is how the feature stays dark. So this read distinguishes the two instead
 * of throwing: `enabled: false` is "the surface is not turned on", and a
 * genuine failure still throws with the server's own message, as every other
 * helper here does.
 */
export async function fetchLotViolations(
  lotId?: string,
): Promise<{ enabled: boolean; rows: LotViolationDetail[] }> {
  const query = lotId ? `?lotId=${encodeURIComponent(lotId)}` : '';
  const res = await fetch(`/api/admin/lot-violations${query}`);
  if (res.status === 404) return { enabled: false, rows: [] };
  if (!res.ok)
    throw new Error(
      (await res.text()) || `Load lot records failed: ${res.status}`,
    );
  return { enabled: true, rows: (await res.json()) as LotViolationDetail[] };
}

export async function fetchLotRecordEvents(
  recordId: string,
): Promise<LotRecordEventDetail[]> {
  return adminRequest(
    `/api/admin/lot-violations?events=${encodeURIComponent(recordId)}`,
    'GET',
    undefined,
    'Load record history failed',
  );
}

export async function createLotViolation(input: {
  lotId: string;
  category: LotViolationCategory;
  effectiveDay: string;
  summary: string;
  internalNote?: string;
}): Promise<{ id: string }> {
  return adminRequest(
    '/api/admin/lot-violations',
    'POST',
    { action: 'create', ...input },
    'Record violation failed',
  );
}

/**
 * The named status transitions. `status` is never sent as a field — it moves
 * only through these, which is what lets the record's history describe its
 * lifecycle. A void requires a reason; the others accept one.
 */
export async function transitionLotViolation(
  action: 'cure' | 'close' | 'reopen' | 'void',
  id: string,
  reason?: LotRecordReasonCode,
): Promise<void> {
  await adminRequest(
    '/api/admin/lot-violations',
    'POST',
    { action, id, ...(reason ? { reason } : {}) },
    'Update violation failed',
  );
}

export async function editLotViolation(
  id: string,
  fields: {
    category?: LotViolationCategory;
    effectiveDay?: string;
    summary?: string;
    internalNote?: string;
  },
  reason?: LotRecordReasonCode,
): Promise<void> {
  await adminRequest(
    '/api/admin/lot-violations',
    'POST',
    { action: 'edit', id, ...fields, ...(reason ? { reason } : {}) },
    'Edit violation failed',
  );
}

// ---------- Dues ledger (ADR 0025, #295) ----------

/**
 * Like `fetchLotViolations`, the feature being off is a STATE rather than a
 * failure: the whole namespace answers 404 while either flag is off, which is
 * how it stays dark.
 */
export async function fetchDuesLedger(
  lotId?: string,
): Promise<{ enabled: boolean; rows: AdminDuesEntryDetail[] }> {
  const query = lotId ? `?lotId=${encodeURIComponent(lotId)}` : '';
  const res = await fetch(`/api/admin/dues-ledger${query}`);
  if (res.status === 404) return { enabled: false, rows: [] };
  if (!res.ok)
    throw new Error((await res.text()) || `Load ledger failed: ${res.status}`);
  return { enabled: true, rows: (await res.json()) as AdminDuesEntryDetail[] };
}

export async function fetchDuesEntryEvents(
  entryId: string,
): Promise<LotRecordEventDetail[]> {
  return adminRequest(
    `/api/admin/dues-ledger?events=${encodeURIComponent(entryId)}`,
    'GET',
    undefined,
    'Load entry history failed',
  );
}

/**
 * Every ledger write carries an `operationKey`, so re-sending the same
 * submission posts nothing twice. The caller keeps one key per form instance
 * and takes a fresh one after a success — never per render, which would make
 * every retry look like a new entry.
 */
export function newOperationKey(): string {
  return crypto.randomUUID();
}

export async function postDuesCharge(input: {
  lotId: string;
  category: DuesChargeCategory;
  amountCents: number;
  effectiveDay: string;
  description: string;
  reference?: string;
  operationKey: string;
}): Promise<{ id: string }> {
  return adminRequest(
    '/api/admin/dues-ledger',
    'POST',
    { action: 'postCharge', ...input },
    'Post charge failed',
  );
}

export async function postDuesPayment(input: {
  lotId: string;
  method: Exclude<DuesPaymentMethod, 'online'>;
  amountCents: number;
  effectiveDay: string;
  description: string;
  reference?: string;
  operationKey: string;
}): Promise<{ id: string }> {
  return adminRequest(
    '/api/admin/dues-ledger',
    'POST',
    { action: 'postPayment', ...input },
    'Post payment failed',
  );
}

export async function postDuesAdjustment(input: {
  lotId: string;
  amountCents: number;
  effectiveDay: string;
  description: string;
  reference?: string;
  operationKey: string;
}): Promise<{ id: string }> {
  return adminRequest(
    '/api/admin/dues-ledger',
    'POST',
    { action: 'postAdjustment', ...input },
    'Post adjustment failed',
  );
}

export async function reverseDuesEntry(input: {
  entryId: string;
  effectiveDay: string;
  description: string;
  operationKey: string;
}): Promise<{ id: string }> {
  return adminRequest(
    '/api/admin/dues-ledger',
    'POST',
    { action: 'reverse', ...input },
    'Reverse entry failed',
  );
}

export async function postBulkAssessment(input: {
  category: DuesChargeCategory;
  amountCents: number;
  effectiveDay: string;
  description: string;
  operationKey: string;
}): Promise<{ posted: number }> {
  return adminRequest(
    '/api/admin/dues-ledger',
    'POST',
    { action: 'postBulkAssessment', ...input },
    'Post assessment failed',
  );
}

// ---------- Online payments (ADR 0025, #545) ----------

/**
 * The board's payments, newest first, and its queue of open exceptions.
 * `enabled: false` is the route's 404: no payment provider is configured, so
 * there is nothing to show — not an empty list.
 */
export async function fetchBoardPayments(filter: {
  lotId?: string;
  status?: PaymentStatus;
}): Promise<{
  enabled: boolean;
  payments: AdminPaymentSummary[];
  exceptions: AdminOpenPaymentException[];
}> {
  const params = new URLSearchParams();
  if (filter.lotId) params.set('lotId', filter.lotId);
  if (filter.status) params.set('status', filter.status);
  const query = params.size ? `?${params.toString()}` : '';
  const res = await fetch(`/api/admin/payments${query}`);
  if (res.status === 404)
    return { enabled: false, payments: [], exceptions: [] };
  if (!res.ok)
    throw new Error(
      (await res.text()) || `Load payments failed: ${res.status}`,
    );
  const body = (await res.json()) as {
    payments: AdminPaymentSummary[];
    exceptions: AdminOpenPaymentException[];
  };
  return { enabled: true, ...body };
}

export async function fetchBoardPayment(
  paymentId: string,
): Promise<AdminPaymentDetail> {
  return adminRequest(
    `/api/admin/payments?id=${encodeURIComponent(paymentId)}`,
    'GET',
    undefined,
    'Load payment failed',
  );
}

/** Asks the provider about one payment now; answers how many facts were new. */
export async function resyncBoardPayment(
  paymentId: string,
): Promise<{ recorded: number }> {
  return adminRequest(
    '/api/admin/payments',
    'POST',
    { action: 'resync', paymentId },
    'Re-sync failed',
  );
}

export async function resolvePaymentException(input: {
  exceptionId: string;
  resolution: BoardPaymentResolution;
  note?: string;
  operationKey: string;
}): Promise<{ id: string }> {
  return adminRequest(
    '/api/admin/payments',
    'POST',
    { action: 'resolveException', ...input },
    'Resolve failed',
  );
}

export async function applyUnmatchedPayment(input: {
  exceptionId: string;
  lotId: string;
  operationKey: string;
}): Promise<{ paymentId: string }> {
  return adminRequest(
    '/api/admin/payments',
    'POST',
    { action: 'applyUnmatched', ...input },
    'Apply failed',
  );
}

/**
 * The treasurer's CSV of provider-sourced ledger entries with an effective
 * day from `from` through `to` (#546). Answers the file's text; the route's
 * refusal text is the error. Not `adminRequest`, which parses JSON: the
 * reply is CSV.
 */
export async function exportProviderEntries(range: {
  from: string;
  to: string;
}): Promise<string> {
  const res = await fetch('/api/admin/payments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'export', ...range }),
  });
  if (!res.ok)
    throw new Error((await res.text()) || `Export failed: ${res.status}`);
  return res.text();
}

// ---------- Announcements ----------
/** Every announcement with its state (#729), drafts and scheduled included. */
export async function fetchAdminAnnouncements(): Promise<AdminAnnouncement[]> {
  return adminRequest<AdminAnnouncement[]>(
    '/api/admin/announcements',
    'GET',
    undefined,
    'Could not load announcements',
  );
}

/**
 * The editor's fields as it sends them. A blank select is `''`, which the
 * route stores as blank; `publishOn` is read only by Schedule.
 */
export interface AnnouncementFields {
  title: string;
  body: string;
  pinned: boolean;
  visibility: Visibility | '';
  category: AnnouncementCategory | '';
  publishOn?: string;
}

/** One of the route's explicit actions, on a new post or the post `id`. */
export async function saveAnnouncement(
  action: AnnouncementAction,
  fields: AnnouncementFields,
  id?: string,
): Promise<void> {
  if (id) {
    await adminRequest(
      '/api/admin/announcements',
      'PATCH',
      { id, action, ...fields },
      'Update failed',
    );
  } else {
    await adminRequest(
      '/api/admin/announcements',
      'POST',
      { action, ...fields },
      'Create failed',
    );
  }
}

export async function deleteAnnouncement(id: string): Promise<void> {
  await adminRequest(
    '/api/admin/announcements',
    'DELETE',
    { id },
    'Delete failed',
  );
}

// ---------- FAQ (#744) ----------

/** Every FAQ Entry, whatever its condition, in the board's order. */
export async function fetchFaqEntries(): Promise<FaqEntry[]> {
  return adminRequest<FaqEntry[]>(
    '/api/admin/faq',
    'GET',
    undefined,
    'Could not load the FAQ',
  );
}

/** A new entry, or entry `id` with every field replaced. */
export async function saveFaqEntry(
  input: FaqInput,
  id?: string,
): Promise<void> {
  await adminSave('/api/admin/faq', input, id);
}

/** Every entry's id, top first; a stale list answers 409. */
export async function reorderFaqEntries(order: string[]): Promise<void> {
  await adminRequest('/api/admin/faq', 'PUT', { order }, 'Reorder failed');
}

export async function deleteFaqEntry(id: string): Promise<void> {
  await adminRequest('/api/admin/faq', 'DELETE', { id }, 'Delete failed');
}

// ---------- Documents ----------
export async function fetchAdminDocuments(): Promise<AdminDocumentItem[]> {
  return adminRequest<AdminDocumentItem[]>(
    '/api/admin/documents',
    'GET',
    undefined,
    'Load admin documents failed',
  );
}

export class DuplicateError extends Error {
  kind: 'exact' | 'near';
  existing?: {
    id: string;
    title?: string;
    category?: string;
    visibility?: string;
  };
  similar?: {
    id: string;
    title?: string;
    filename?: string;
    category?: string;
    visibility?: string;
  }[];

  constructor(
    kind: 'exact' | 'near',
    payload: {
      existing?: DuplicateError['existing'];
      similar?: DuplicateError['similar'];
    },
  ) {
    super(kind === 'exact' ? 'exact-duplicate' : 'near-duplicate');
    this.name = 'DuplicateError';
    this.kind = kind;
    this.existing = payload.existing;
    this.similar = payload.similar;
  }
}

export async function uploadDocument(
  file: File,
  title: string,
  category: string,
  visibility: string = 'board',
  confirmDuplicate: boolean = false,
  /** Document Description and Document Date (#732); blank stores none. */
  details: { description?: string; documentDate?: string } = {},
): Promise<void> {
  const form = new FormData();
  form.set('file', file);
  form.set('title', title);
  form.set('category', category);
  form.set('visibility', visibility);
  if (details.description) form.set('description', details.description);
  if (details.documentDate) form.set('documentDate', details.documentDate);
  if (confirmDuplicate) form.set('confirmDuplicate', 'true');
  const res = await fetch('/api/admin/documents', {
    method: 'POST',
    body: form,
  });
  if (res.status === 409) {
    const body = (await res.json().catch(() => ({}))) as {
      error?: string;
      warning?: string;
      existing?: DuplicateError['existing'];
      similar?: DuplicateError['similar'];
    };
    if (body.error === 'exact-duplicate')
      throw new DuplicateError('exact', { existing: body.existing });
    if (body.warning === 'near-duplicate')
      throw new DuplicateError('near', { similar: body.similar });
  }
  // Same contract as adminRequest, spelled out because this one posts
  // FormData and has to inspect a 409 body for the duplicate cases first.
  if (!res.ok)
    throw new Error((await res.text()) || `Upload failed: ${res.status}`);
}

export async function fetchDuplicates(): Promise<DuplicatesView> {
  return adminRequest<DuplicatesView>(
    '/api/admin/duplicates',
    'GET',
    undefined,
    'Load duplicates failed',
  );
}

// A delete the server refused because a recorded change cites the document as
// evidence (#442). The route answers 409 { error: 'document-cited', citedBy }.
function citingRecordPhrase(citedBy: unknown[]): string {
  const names = citedBy.map(
    (k) => CITING_RECORD_PHRASE[k as CitingRecordKind] ?? 'record',
  );
  return names.length === 0 ? 'record' : names.join(' and ');
}

/**
 * Send a request that deletes documents (a delete, or a duplicate resolution
 * that also keeps some), turning a document-cited 409 into a sentence.
 */
async function sendDocumentDeletion(
  url: string,
  method: 'DELETE' | 'POST',
  body: unknown,
  fallback: string,
  cited: (records: string, plural: boolean) => string,
): Promise<void> {
  const res = await fetch(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (res.ok) return;
  // A body can be read only once, so read it as text and parse it from that.
  const text = await res.text();
  if (res.status === 409) {
    let refusal: { error?: string; citedBy?: unknown } = {};
    try {
      refusal = JSON.parse(text) as typeof refusal;
    } catch {
      // Not JSON: fall through to the plain-text error below.
    }
    if (refusal.error === 'document-cited') {
      const kinds = Array.isArray(refusal.citedBy) ? refusal.citedBy : [];
      throw new Error(cited(citingRecordPhrase(kinds), kinds.length > 1));
    }
  }
  // Same contract as adminRequest for every other failure.
  throw new Error(text || `${fallback}: ${res.status}`);
}

export async function resolveDuplicates(
  keepIds: string[],
  deleteIds: string[],
): Promise<void> {
  await sendDocumentDeletion(
    '/api/admin/duplicates',
    'POST',
    { action: 'resolve', keepIds, deleteIds },
    'Resolve failed',
    (records) =>
      `Nothing was deleted or kept: a document marked for deletion is cited as evidence by a recorded ${records}.`,
  );
}

export async function editDocument(
  id: string,
  patch: {
    title?: string;
    category?: string;
    visibility?: string;
    tenantVisible?: boolean;
    /** Blank clears it (#732). */
    description?: string;
    /** Blank clears it (#732). */
    documentDate?: string;
  },
): Promise<void> {
  await adminRequest(
    '/api/admin/documents',
    'PATCH',
    { id, ...patch },
    'Edit failed',
  );
}

export async function deleteDocument(id: string): Promise<void> {
  await sendDocumentDeletion(
    '/api/admin/documents',
    'DELETE',
    { id },
    'Delete failed',
    (records, plural) =>
      `This document can't be deleted: a recorded ${records} ${plural ? 'cite' : 'cites'} it as evidence.`,
  );
}

// ---------- Settings (singletons) ----------
/** The board's read of the dues blob; see the route for why it is board-only. */
export async function fetchDuesSettings(): Promise<DuesSettings> {
  return adminRequest('/api/admin/dues', 'GET', undefined, 'Load dues failed');
}

export async function saveDues(dues: DuesSettings): Promise<void> {
  await adminRequest('/api/admin/dues', 'PUT', dues, 'Save dues failed');
}

export async function saveSite(site: SiteSettings): Promise<void> {
  await adminRequest('/api/admin/site', 'PUT', site, 'Save site failed');
}

/**
 * Uploads a new home hero photo (#742) as a multipart form, which the server
 * converts and stores before it replaces the current one. Answers the stored
 * photo; a refusal throws the server's message, as `adminRequest` does.
 */
export async function uploadHeroPhoto(
  photo: File,
  alt: string,
  credit: string,
  permission: boolean,
): Promise<HeroPhoto> {
  const form = new FormData();
  form.set('photo', photo);
  form.set('alt', alt);
  form.set('credit', credit);
  if (permission) form.set('permission', 'on');
  const res = await fetch('/api/admin/site/hero-photo', {
    method: 'POST',
    body: form,
  });
  if (!res.ok)
    throw new Error((await res.text()) || `Upload failed: ${res.status}`);
  return ((await res.json()) as { heroPhoto: HeroPhoto }).heroPhoto;
}

/** Changes the stored hero photo's alt text and credit, with no new upload. */
export async function saveHeroPhotoText(
  id: string,
  alt: string,
  credit: string,
): Promise<void> {
  await adminRequest(
    '/api/admin/site/hero-photo',
    'PATCH',
    { id, alt, credit },
    'Save failed',
  );
}

/** Removes the hero photo; photo mode is left as it is. */
export async function removeHeroPhoto(id: string): Promise<void> {
  await adminRequest(
    '/api/admin/site/hero-photo',
    'DELETE',
    { id },
    'Remove failed',
  );
}

/**
 * The audited gate transition (#363, ADR 0024): compare-and-swaps one
 * feature gate from `expected` (the value the form loaded with) to `value`.
 * A stale `expected` — someone else changed the gate first — answers `409`
 * with a message the caller should show and then reload from.
 */
export async function setSiteGate(
  key: SiteGateKey,
  expected: boolean,
  value: boolean,
): Promise<void> {
  await adminRequest(
    '/api/admin/site',
    'POST',
    { action: 'setGate', key, expected, value },
    'Save failed',
  );
}

// ---------- Roster (board-only reads + writes) ----------
/** Every Lot, for the pickers in the meeting, election, proxy, violation, and
 * dues panels. */
export async function fetchLots(): Promise<LotSummary[]> {
  return adminRequest(
    '/api/admin/roster-lots',
    'GET',
    undefined,
    'Load lots failed',
  );
}

// ---------- Board membership (handoff) ----------
export async function fetchBoardMembers(): Promise<MemberUser[]> {
  const data = await adminRequest<{ board: MemberUser[] }>(
    '/api/admin/roles',
    'GET',
    undefined,
    'Load board failed',
  );
  return data.board;
}

export async function promoteToBoard(email: string): Promise<void> {
  await adminRequest(
    '/api/admin/roles',
    'POST',
    { action: 'promote', email },
    'Promote failed',
  );
}

export async function demoteFromBoard(userId: string): Promise<void> {
  await adminRequest(
    '/api/admin/roles',
    'POST',
    { action: 'demote', userId },
    'Demote failed',
  );
}

// ---------- Reports ----------
export async function fetchReports(cursor?: string): Promise<ReportPage> {
  const params = new URLSearchParams({ limit: String(REPORT_PAGE_SIZE) });
  if (cursor) params.set('cursor', cursor);
  return adminRequest<ReportPage>(
    `/api/admin/reports?${params}`,
    'GET',
    undefined,
    'Load reports failed',
  );
}

export async function fetchReport(id: string): Promise<ReportDetail> {
  return adminRequest<ReportDetail>(
    `/api/admin/reports?id=${encodeURIComponent(id)}`,
    'GET',
    undefined,
    'Load report failed',
  );
}

export async function deleteReport(id: string): Promise<void> {
  await adminRequest('/api/admin/reports', 'DELETE', { id }, 'Delete failed');
}

// ---------- Board roster (retired by #218) ----------
// /api/admin/board-people and /api/admin/board-terms are gone: the identity
// layer moved to the party roster and board_service_terms. The meeting record
// still references legacy board_people until its Person repointing, so the
// record-keeping pickers read the flat list from the meetings surface.
export async function fetchMeetingRosterPeople(): Promise<
  { id: string; fullName: string }[]
> {
  return adminRequest(
    '/api/admin/meetings?roster=people',
    'GET',
    undefined,
    'Load board failed',
  );
}

/** Who may act for one lot, current holders and former ones alike. */
export interface LotPeople {
  lotId: string;
  persons: { id: string; fullName: string; current: boolean }[];
}

/**
 * Who may act for each lot — the roster's Lot Authority, grouped by lot, for
 * the member attendance / member vote / ballot / proxy pickers (#248 part 2).
 * Former holders are included with `current: false` so a past occasion can
 * still be recorded; lots nobody has ever held are simply absent.
 */
export async function fetchLotPeople(): Promise<LotPeople[]> {
  return adminRequest(
    '/api/admin/meetings?roster=lot-people',
    'GET',
    undefined,
    'Load lot people failed',
  );
}

/** The party-roster people list (empty until the flip's backfill runs). */
export async function fetchRosterPeople(): Promise<
  { partyId: string; displayName: string }[]
> {
  const roster = await adminRequest<{
    people: { partyId: string; displayName: string }[];
  }>('/api/admin/roster', 'GET', undefined, 'Load roster failed');
  return roster.people;
}

/** Lots for the certification qualifying-lot picker. */
export async function fetchRosterLots(): Promise<
  { id: string; address: string }[]
> {
  const roster = await adminRequest<{
    lots: { id: string; address: string }[];
  }>('/api/admin/roster', 'GET', undefined, 'Load roster failed');
  return roster.lots;
}

// ---------- Meetings ----------
// Named fetchMeetings, not fetchAdminMeetings: that name already belongs to the
// server-side read helper in src/server/content/reads.ts, and this module is
// entirely admin-scoped, so the prefix would carry no information here.
export async function fetchMeetings(): Promise<MeetingSummary[]> {
  return adminRequest(
    '/api/admin/meetings',
    'GET',
    undefined,
    'Load meetings failed',
  );
}

export async function fetchMeeting(id: string): Promise<MeetingDetail> {
  return adminRequest(
    `/api/admin/meetings?id=${encodeURIComponent(id)}`,
    'GET',
    undefined,
    'Load meeting failed',
  );
}

/**
 * Every motion in the archive, flat and newest-meeting-first, for the pickers
 * that offer or resolve a motion independently of its meeting. One request in
 * place of the meeting list plus a detail fetch per meeting with motions
 * (#237).
 */
export async function fetchAllMotions(): Promise<MotionOption[]> {
  return adminRequest(
    '/api/admin/meetings?motions=all',
    'GET',
    undefined,
    'Load motions failed',
  );
}

export async function saveMeeting(
  data: MeetingInput,
  id?: string,
): Promise<void> {
  await adminSave('/api/admin/meetings', data, id, 'Save meeting failed');
}

export async function deleteMeeting(id: string): Promise<void> {
  await adminRequest('/api/admin/meetings', 'DELETE', { id }, 'Delete failed');
}

export async function approveMeeting(meetingId: string): Promise<void> {
  await adminRequest(
    '/api/admin/meetings',
    'POST',
    { action: 'approve', meetingId },
    'Approve failed',
  );
}

export async function unapproveMeeting(meetingId: string): Promise<void> {
  await adminRequest(
    '/api/admin/meetings',
    'POST',
    { action: 'unapprove', meetingId },
    'Unapprove failed',
  );
}

export async function setAttendance(
  meetingId: string,
  entries: { personId: string; present: boolean }[],
): Promise<void> {
  await adminRequest(
    '/api/admin/meetings',
    'POST',
    { action: 'setAttendance', meetingId, entries },
    'Save attendance failed',
  );
}

export async function setMemberAttendance(
  meetingId: string,
  entries: {
    propertyId: string;
    present: boolean;
    representedByPersonId?: string | null;
    proxyId?: string | null;
  }[],
): Promise<void> {
  await adminRequest(
    '/api/admin/meetings',
    'POST',
    {
      action: 'setMemberAttendance',
      meetingId,
      entries,
    },
    'Save attendance failed',
  );
}

// ---------- Motions ----------
export async function saveMotion(
  data: MotionInput,
  id?: string,
): Promise<string | undefined> {
  if (id) {
    await adminRequest(
      '/api/admin/motions',
      'PATCH',
      { id, ...data },
      'Save motion failed',
    );
    return undefined;
  }
  // Create returns { id } — the caller needs it right away to record the
  // roll call for the motion it just created.
  const body = await adminRequest<{ id: string }>(
    '/api/admin/motions',
    'POST',
    data,
    'Save motion failed',
  );
  return body.id;
}

export async function deleteMotion(id: string): Promise<void> {
  await adminRequest('/api/admin/motions', 'DELETE', { id }, 'Delete failed');
}

export async function openMotionVoting(id: string): Promise<void> {
  await adminRequest(
    '/api/admin/motions',
    'POST',
    { action: 'openVoting', id },
    'Open voting failed',
  );
}

export async function closeMotionVoting(id: string): Promise<void> {
  await adminRequest(
    '/api/admin/motions',
    'POST',
    { action: 'closeVoting', id },
    'Close voting failed',
  );
}

export async function setVotes(
  motionId: string,
  entries: { personId: string; choice: VoteChoice }[],
): Promise<void> {
  await adminRequest(
    '/api/admin/motions',
    'POST',
    { action: 'setVotes', motionId, entries },
    'Save votes failed',
  );
}

export async function setMemberVotes(
  motionId: string,
  entries: {
    propertyId: string;
    choice: MemberVoteChoice;
    castByPersonId?: string | null;
    proxyId?: string | null;
  }[],
): Promise<void> {
  await adminRequest(
    '/api/admin/motions',
    'POST',
    { action: 'setMemberVotes', motionId, entries },
    'Save votes failed',
  );
}

// ---------- Resolutions ----------
// GET already returns every resolution's full detail (drafts included, no
// tier filter — see fetchAdminResolutions), so unlike meetings/motions there
// is no separate single-record fetch: the list read IS the detail read.
export async function fetchResolutions(): Promise<ResolutionDetail[]> {
  return adminRequest(
    '/api/admin/resolutions',
    'GET',
    undefined,
    'Load resolutions failed',
  );
}

export async function saveResolution(
  data: ResolutionInput,
  id?: string,
): Promise<void> {
  await adminSave('/api/admin/resolutions', data, id, 'Save resolution failed');
}

export async function deleteResolution(id: string): Promise<void> {
  await adminRequest(
    '/api/admin/resolutions',
    'DELETE',
    { id },
    'Delete failed',
  );
}

export async function adoptResolution(
  id: string,
  effectiveDate: string,
  motionId?: string | null,
): Promise<void> {
  await adminRequest(
    '/api/admin/resolutions',
    'POST',
    {
      action: 'adopt',
      id,
      effectiveDate,
      motionId: motionId || undefined,
    },
    'Adopt failed',
  );
}

export async function supersedeResolution(
  id: string,
  supersedesId: string,
  effectiveDate: string,
  motionId?: string | null,
): Promise<void> {
  await adminRequest(
    '/api/admin/resolutions',
    'POST',
    {
      action: 'supersede',
      id,
      supersedesId,
      effectiveDate,
      motionId: motionId || undefined,
    },
    'Supersede failed',
  );
}

export async function repealResolution(id: string): Promise<void> {
  await adminRequest(
    '/api/admin/resolutions',
    'POST',
    { action: 'repeal', id },
    'Repeal failed',
  );
}

// ---------- Elections ----------
// GET already returns every election's full detail (drafts included, no tier
// filter, candidates and ballots nested — see fetchAdminElections), so like
// resolutions there is no separate single-election fetch: the list read IS
// the detail read.
export async function fetchElections(): Promise<ElectionDetail[]> {
  return adminRequest(
    '/api/admin/elections',
    'GET',
    undefined,
    'Load elections failed',
  );
}

export async function saveElection(
  data: ElectionInput,
  id?: string,
): Promise<void> {
  const { source: _source, ...patchData } = data;
  await adminRequest(
    '/api/admin/elections',
    id ? 'PATCH' : 'POST',
    id ? { id, ...patchData } : data,
    'Save election failed',
  );
}

export async function openElection(id: string): Promise<void> {
  await adminRequest(
    '/api/admin/elections',
    'POST',
    { action: 'open', id },
    'Open failed',
  );
}

export async function deleteElection(id: string): Promise<void> {
  await adminRequest('/api/admin/elections', 'DELETE', { id }, 'Delete failed');
}

export async function closeElection(id: string): Promise<void> {
  await adminRequest(
    '/api/admin/elections',
    'POST',
    { action: 'close', id },
    'Close failed',
  );
}

export async function voidElection(id: string): Promise<void> {
  await adminRequest(
    '/api/admin/elections',
    'POST',
    { action: 'void', id },
    'Void failed',
  );
}

// Per-winner term fields — a single shared termStart would be wrong for a
// staggered board, where the top vote-getter and the runner-up can seat for
// different lengths.
export async function certifyElection(
  id: string,
  winners: {
    candidateId: string;
    personId?: string | null;
    qualifyingLotId: string;
    startDay: string;
    scheduledEndDay: string;
    office?: string | null;
  }[],
): Promise<void> {
  await adminRequest(
    '/api/admin/elections',
    'POST',
    { action: 'certify', id, winners },
    'Certify failed',
  );
}

export async function uncertifyElection(id: string): Promise<void> {
  await adminRequest(
    '/api/admin/elections',
    'POST',
    { action: 'uncertify', id },
    'Uncertify failed',
  );
}

export async function setTallies(
  electionId: string,
  entries: { candidateId: string; votes: number }[],
): Promise<void> {
  await adminRequest(
    '/api/admin/elections',
    'POST',
    { action: 'setTallies', electionId, entries },
    'Save tallies failed',
  );
}

export async function setBallots(
  electionId: string,
  entries: {
    propertyId: string;
    weight?: number;
    proxyId?: string | null;
    castByPersonId?: string | null;
  }[],
): Promise<void> {
  await adminRequest(
    '/api/admin/elections',
    'POST',
    { action: 'setBallots', electionId, entries },
    'Save ballots failed',
  );
}

// ---------- Candidates ----------
// CandidateInput (unlike MotionInput) carries no electionId — the server
// route reads it as a separate top-level field on create, and ignores it on
// PATCH — so it is a separate parameter here rather than folded into data.
export async function saveCandidate(
  electionId: string,
  data: CandidateInput,
  id?: string,
): Promise<void> {
  await adminRequest(
    '/api/admin/candidates',
    id ? 'PATCH' : 'POST',
    id ? { id, ...data } : { electionId, ...data },
    'Save candidate failed',
  );
}

export async function deleteCandidate(id: string): Promise<void> {
  await adminRequest(
    '/api/admin/candidates',
    'DELETE',
    { id },
    'Delete failed',
  );
}

// ---------- Calendar entries ----------
// The cached Association Calendar entries on one day, for the meeting and
// election forms' "Calendar entry" picker (#739).
export async function fetchCalendarEntryOptions(
  date: string,
): Promise<CalendarEntryOptions> {
  return adminRequest(
    `/api/admin/calendar-entries?date=${encodeURIComponent(date)}`,
    'GET',
    undefined,
    'Load calendar entries failed',
  );
}

// ---------- Proxies ----------
// GET returns every proxy with names resolved (see fetchAdminProxies) — like
// resolutions and elections, the list read IS the detail read.
export async function fetchProxies(): Promise<ProxyDetail[]> {
  return adminRequest(
    '/api/admin/proxies',
    'GET',
    undefined,
    'Load proxies failed',
  );
}

export async function saveProxy(data: ProxyInput, id?: string): Promise<void> {
  await adminSave('/api/admin/proxies', data, id, 'Save proxy failed');
}

export async function deleteProxy(id: string): Promise<void> {
  await adminRequest('/api/admin/proxies', 'DELETE', { id }, 'Delete failed');
}
