// Seeds and callers shared by the Site Search suites (#734):
// `site-search.test.ts` (the endpoint) and `search-page.test.ts` (the page).
// Every value is synthetic.
import { env } from 'cloudflare:test';
import { sql } from 'drizzle-orm';
import type { CalendarEntry } from '../../src/lib/calendar';
import type { AuthContext } from '../../src/server/authz/guards';
import { getDb } from '../../src/server/db/client';
import { callerContext } from './caller-context';

export const NOW = Date.parse('2026-07-11T12:00:00Z') / 1000;

export async function seedDocument(d: {
  id: string;
  title: string;
  category?: string;
  visibility?: 'public' | 'homeowner' | 'board';
  tenantVisible?: boolean;
  description?: string | null;
  documentDate?: string | null;
  added?: string;
}) {
  const uploaded = Date.parse(`${d.added ?? '2026-07-11'}T12:00:00Z`) / 1000;
  await getDb(env).run(sql`
    INSERT INTO documents (id, title, category, visibility, tenant_visible,
      description, document_date, r2_key, filename, size_bytes, content_type,
      uploaded_at, updated_at)
    VALUES (${d.id}, ${d.title}, ${d.category ?? 'Policies'},
      ${d.visibility ?? 'public'}, ${d.tenantVisible ? 1 : 0},
      ${d.description ?? null}, ${d.documentDate ?? null},
      ${`documents/${d.id}`}, ${`${d.id}.pdf`}, 10, 'application/pdf',
      ${uploaded}, ${uploaded})`);
}

export async function seedAnnouncement(a: {
  id: string;
  title: string;
  body?: string | null;
  publishOn?: string | null;
  visibility?: 'public' | 'homeowner' | 'board' | null;
  category?: string | null;
}) {
  const publishOn = a.publishOn === undefined ? '2026-01-05' : a.publishOn;
  const complete = publishOn !== null;
  await getDb(env).run(sql`
    INSERT INTO announcements (id, title, body, publish_on, pinned, visibility,
      category)
    VALUES (${a.id}, ${a.title},
      ${a.body === undefined ? (complete ? 'Body text.' : null) : a.body},
      ${publishOn}, 0,
      ${a.visibility === undefined ? (complete ? 'public' : null) : a.visibility},
      ${a.category === undefined ? (complete ? 'general' : null) : a.category})`);
}

export async function seedMeeting(m: {
  id: string;
  title: string;
  date?: string;
  kind?: 'regular' | 'special' | 'annual';
  status?: 'draft' | 'approved';
  visibility?: 'public' | 'homeowner' | 'board';
  summary?: string | null;
  calendarEntryId?: string | null;
}) {
  await getDb(env).run(sql`
    INSERT INTO meetings (id, body, kind, date, title, summary_md, status,
      visibility, calendar_entry_id, created_by, created_at, updated_at)
    VALUES (${m.id}, 'board', ${m.kind ?? 'regular'}, ${m.date ?? '2026-03-01'},
      ${m.title}, ${m.summary ?? null}, ${m.status ?? 'draft'},
      ${m.visibility ?? 'public'}, ${m.calendarEntryId ?? null}, 'board-1',
      ${NOW}, ${NOW})`);
}

export async function seedResolution(r: {
  id: string;
  number: string;
  title: string;
  body?: string;
  status?: 'draft' | 'in_force' | 'superseded' | 'repealed';
  visibility?: 'public' | 'homeowner' | 'board';
  effectiveDate?: string | null;
}) {
  const status = r.status ?? 'in_force';
  await getDb(env).run(sql`
    INSERT INTO resolutions (id, number, title, body_md, effective_date, status,
      visibility, created_by, created_at, updated_at)
    VALUES (${r.id}, ${r.number}, ${r.title}, ${r.body ?? 'Resolved.'},
      ${r.effectiveDate === undefined ? (status === 'draft' ? null : '2026-02-01') : r.effectiveDate},
      ${status}, ${r.visibility ?? 'public'}, 'board-1', ${NOW}, ${NOW})`);
}

export async function seedElection(e: {
  id: string;
  title: string;
  status?: 'draft' | 'open' | 'closed' | 'certified' | 'void';
  visibility?: 'public' | 'homeowner' | 'board';
  date?: string;
  calendarEntryId?: string | null;
}) {
  await getDb(env).run(sql`
    INSERT INTO elections (id, title, seats, election_date, source, status,
      visibility, calendar_entry_id, created_by, created_at, updated_at)
    VALUES (${e.id}, ${e.title}, 1, ${e.date ?? '2026-04-01'}, 'recorded',
      ${e.status ?? 'certified'}, ${e.visibility ?? 'public'},
      ${e.calendarEntryId ?? null}, 'board-1', ${NOW}, ${NOW})`);
}

/** Turn on both gates a tenant's documents need (#294). */
export async function enableTenantAccess() {
  await getDb(env).run(sql`
    INSERT INTO settings (key, value, updated_at)
    VALUES ('site', ${JSON.stringify({ officialMode: true, tenantAccessEnabled: true })}, ${Date.now()})
    ON CONFLICT (key) DO UPDATE SET value = excluded.value`);
}

export async function clearSearchTables() {
  const db = getDb(env);
  for (const table of [
    'settings',
    'documents',
    'announcements',
    'elections',
    'resolutions',
    'meetings',
  ]) {
    await db.run(sql.raw(`DELETE FROM ${table}`));
  }
}

const CALENDAR_ID = 'association-calendar@example.test';
const mutableEnv = env as unknown as Record<string, unknown>;

/**
 * No Association Calendar and no cached copy, whatever the machine's `.env`
 * says, until a test seeds one with `seedCalendarEntries`.
 */
export async function resetAssociationCalendar() {
  await env.KV.delete('calendar:entries');
  await env.KV.delete('calendar:checked-at');
  mutableEnv.PUBLIC_GOOGLE_CALENDAR_ID = '';
  delete mutableEnv.GOOGLE_CALENDAR_API_KEY;
}

/** Configure the Association Calendar and cache these entries as current. */
export async function seedCalendarEntries(entries: CalendarEntry[]) {
  mutableEnv.PUBLIC_GOOGLE_CALENDAR_ID = CALENDAR_ID;
  mutableEnv.GOOGLE_CALENDAR_API_KEY = 'test-calendar-key';
  await env.KV.put('calendar:entries', JSON.stringify({ entries }));
  await env.KV.put('calendar:checked-at', new Date().toISOString());
}

/** An all-day Association Calendar entry on Association Day `day`. */
export function calendarEntry(
  id: string,
  title: string,
  day: string,
  overrides: Partial<CalendarEntry> = {},
): CalendarEntry {
  const next = new Date(`${day}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return {
    id,
    title,
    start: day,
    end: next.toISOString().slice(0, 10),
    allDay: true,
    location: null,
    description: null,
    meetLink: null,
    ...overrides,
  };
}

export const CALLERS = {
  visitor: null,
  unverified: callerContext('unverified-1', 'visitor', []),
  tenant: {
    ...callerContext('tenant-1', 'visitor', []),
    capabilities: new Set(['tenant']),
  } as AuthContext,
  homeowner: callerContext('owner-1', 'homeowner', ['lot-1']),
  board: callerContext('board-1', 'board', []),
} satisfies Record<string, AuthContext | null>;
export type Caller = keyof typeof CALLERS;
