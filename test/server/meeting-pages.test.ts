// Page-level (integration) tests for the public meeting record pages,
// rendered through the real Astro Container API inside the actual Workers
// runtime (via @cloudflare/vitest-pool-workers), so `import { env } from
// 'cloudflare:workers'` in the pages resolves exactly as it does in
// production and role-gated D1 reads are exercised for real.
//
// This requires Astro's own Vite plugins (astro compiler, React renderer)
// merged into vitest.workers.config.ts alongside the cloudflareTest plugin —
// see the comment there for why, and for the es-module-lexer alias that
// keeps that merge from tripping an unhandled-rejection under workerd's
// "no runtime WebAssembly.compile" restriction.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import { getDb } from '../../src/server/db/client';
import * as fx from './fixtures';
import {
  meetings,
  motions,
  boardVotes,
  boardAttendance,
  lots,
  memberAttendance,
  memberVotes,
  documents,
  meetingDocuments,
} from '../../src/server/db/schema';
import { parties, people, ownerships } from '../../src/server/db/roster-schema';
import MeetingsPage from '../../src/pages/meetings.astro';
import MeetingDetailPage from '../../src/pages/meetings/[id].astro';
import NotFoundPage from '../../src/pages/404.astro';
import { callerContext } from './caller-context';
import { seedPeopleRows } from './fixtures';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

const now = new Date();

beforeEach(async () => {
  const db = getDb(env);
  await db.delete(memberVotes);
  await db.delete(boardVotes);
  await db.delete(memberAttendance);
  await db.delete(boardAttendance);
  await db.delete(motions);
  await db.delete(meetings);
  await db.delete(documents);
  // #248 part 2: ownerships reference both parties and lots with
  // RESTRICT, so the roster goes before the lots it points at.
  await db.delete(ownerships);
  await db.delete(people);
  await db.delete(parties);
  await db.delete(lots);
});

/**
 * A container wired for these pages: the React renderer (Header renders
 * <SignOutButton client:idle /> whenever `locals.authContext` is set — i.e.
 * whenever the caller is "signed in" — so any locals-bearing render needs
 * it), and the real 404 page registered at /404 so `Astro.rewrite('/404')`
 * has somewhere to go, matching how the Workers runtime resolves it in
 * production.
 */
async function makeContainer() {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  container.insertPageRoute('/404', NotFoundPage);
  return container;
}

async function seedMeeting(opts: {
  id: string;
  status: 'draft' | 'approved';
  visibility: 'public' | 'homeowner' | 'board';
  title?: string;
  quorumRequired?: number | null;
  body?: 'board' | 'member';
  summaryMd?: string;
  documentId?: string;
  startTime?: string;
  location?: string;
}) {
  await getDb(env)
    .insert(meetings)
    .values({
      id: opts.id,
      body: opts.body ?? 'board',
      kind: 'regular',
      date: '2026-09-14',
      title: opts.title ?? `T-${opts.id}`,
      status: opts.status,
      visibility: opts.visibility,
      quorumRequired: opts.quorumRequired ?? null,
      summaryMd: opts.summaryMd ?? null,
      startTime: opts.startTime ?? null,
      location: opts.location ?? null,
      createdBy: 'u1',
      createdAt: now,
      updatedAt: now,
    });
  // The minutes link is a Minutes attachment since #731.
  if (opts.documentId)
    await getDb(env).insert(meetingDocuments).values({
      meetingId: opts.id,
      documentId: opts.documentId,
      role: 'minutes',
      position: 0,
    });
}

async function seedDocument(
  id: string,
  title: string,
  visibility: 'public' | 'homeowner' | 'board',
  contentType = 'application/pdf',
) {
  await getDb(env)
    .insert(documents)
    .values({
      id,
      title,
      category: 'Minutes',
      visibility,
      r2Key: `documents/${id}/file.pdf`,
      filename: 'file.pdf',
      sizeBytes: 1024,
      contentType,
      uploadedAt: now,
      updatedAt: now,
    });
}

/** The page's Documents section, whichever half of the page holds it. */
function findDocumentsSection(html: string) {
  return html.match(
    /<section[^>]*\bid="documents"[^>]*>([\s\S]*?)<\/section>|<section[^>]*aria-labelledby="documents"[^>]*>([\s\S]*?)<\/section>/,
  );
}

async function seedProperty(
  id: string,
  opts: { weight?: number; status?: 'active' | 'inactive' } = {},
) {
  await fx.seedProperty(id, {
    ...(opts.weight === undefined ? {} : { voteWeight: opts.weight }),
    ...(opts.status === undefined ? {} : { status: opts.status }),
  });
}

async function seedPersonFor(id: string, propertyId: string, fullName: string) {
  await fx.seedLotAuthority(id, propertyId, { fullName });
}

describe('/meetings', () => {
  // Drafts are listed at their tier since ADR 0031; meeting-notice-pages
  // covers the states and the groups.
  it('lists a meeting at its tier and hides one above it', async () => {
    await seedMeeting({
      id: 'approved1',
      status: 'approved',
      visibility: 'public',
      title: 'August Meeting',
    });
    await seedMeeting({
      id: 'board1',
      status: 'approved',
      visibility: 'board',
      title: 'Board-Only Session',
    });
    const container = await makeContainer();
    const html = await container.renderToString(MeetingsPage, {
      request: new Request('http://localhost/meetings'),
    });
    expect(html).toMatch(/<h1 class="page-band__title">Meetings<\/h1>/);
    expect(html).toContain('August Meeting');
    expect(html).not.toContain('Board-Only Session');
    // #676 §1: public copy never says "residents association".
    expect(html).not.toMatch(/residents association/i);
  });

  it('links each meeting row to its page and counts the meetings', async () => {
    await seedMeeting({
      id: 'approved1',
      status: 'approved',
      visibility: 'public',
      title: 'August Meeting',
    });
    const container = await makeContainer();
    const html = await container.renderToString(MeetingsPage, {
      request: new Request('http://localhost/meetings'),
    });
    expect(html).toMatch(
      /<a[^>]*href="\/meetings\/approved1"[^>]*>[\s\S]*?August Meeting/,
    );
    expect(html).toMatch(
      /class="list-page__count"[^>]*>[\s\S]*?1 meeting<\/strong>/,
    );
  });

  it('says so when no meeting is scheduled', async () => {
    const container = await makeContainer();
    const html = await container.renderToString(MeetingsPage, {
      request: new Request('http://localhost/meetings'),
    });
    expect(html).toContain('No meetings have been scheduled yet.');
    expect(html).not.toContain('class="list-page__count"');
  });
});

describe('/meetings/[id]', () => {
  // A draft has a page at its tier since ADR 0031, so the tier alone decides
  // the 404 here; meeting-notice-pages covers every state and caller class.
  it("404s a homeowner-tier draft meeting's detail URL for a signed-in caller who is not a homeowner", async () => {
    await seedMeeting({
      id: 'draft1',
      status: 'draft',
      visibility: 'homeowner',
      title: 'Secret Draft Meeting',
    });
    const container = await makeContainer();
    // renderToString discards the response status — Astro.rewrite('/404')
    // itself sets status 200; it's isRoute404(route.route) inside Astro's
    // renderPage, keyed on the target literally being the /404 route, that
    // forces the real 404 status. renderToResponse is what can catch a
    // regression where the body still reads "not found" but the status
    // silently isn't 404 (e.g. a hand-rolled 200 page with 404-ish copy).
    const res = await container.renderToResponse(MeetingDetailPage, {
      params: { id: 'draft1' },
      locals: {
        authContext: callerContext('u', 'visitor', []),
      } as unknown as App.Locals,
      request: new Request('http://localhost/meetings/draft1'),
    });
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(html).toContain('Page not found');
    // The 404 must not leak that a meeting exists at this id.
    expect(html).not.toContain('Secret Draft Meeting');
  });

  it("404s a board-visibility meeting's detail URL for a homeowner", async () => {
    await seedMeeting({
      id: 'boardonly1',
      status: 'approved',
      visibility: 'board',
      title: 'Board-Only Session',
    });
    const container = await makeContainer();
    const res = await container.renderToResponse(MeetingDetailPage, {
      params: { id: 'boardonly1' },
      locals: {
        authContext: callerContext('h', 'homeowner', ['p1']),
      } as unknown as App.Locals,
      request: new Request('http://localhost/meetings/boardonly1'),
    });
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(html).toContain('Page not found');
    expect(html).not.toContain('Board-Only Session');
  });

  it('renders an approved public meeting title and its motion text', async () => {
    await seedMeeting({
      id: 'pub1',
      status: 'approved',
      visibility: 'public',
      title: 'September Meeting',
    });
    await getDb(env).insert(motions).values({
      id: 'mo1',
      meetingId: 'pub1',
      sequence: 1,
      text: 'Approve the annual budget',
      moverPersonId: null,
      secondPersonId: null,
      outcome: 'passed',
      createdBy: 'u1',
      createdAt: now,
      updatedAt: now,
    });
    const container = await makeContainer();
    const html = await container.renderToString(MeetingDetailPage, {
      params: { id: 'pub1' },
      request: new Request('http://localhost/meetings/pub1'),
    });
    expect(html).toContain('September Meeting');
    expect(html).toContain('Approve the annual budget');
    // No roll call was recorded for this motion — must never render a
    // fabricated 0-0 tally.
    expect(html).toContain('Vote not recorded');
  });

  it('lists the date, the type and the approved minutes in a Details card, leaving out what was never recorded', async () => {
    await seedMeeting({ id: 'det1', status: 'approved', visibility: 'public' });
    const container = await makeContainer();
    const html = await container.renderToString(MeetingDetailPage, {
      params: { id: 'det1' },
      request: new Request('http://localhost/meetings/det1'),
    });

    const details = html.match(
      /<aside[^>]*aria-label="Meeting details"[^>]*>([\s\S]*?)<\/aside>/,
    );
    expect(details, 'a details card').not.toBeNull();
    expect(details![1]).toContain('<dt>Date</dt><dd>September 14, 2026</dd>');
    expect(details![1]).toContain(
      '<dt>Type</dt><dd>Board regular meeting</dd>',
    );
    expect(details![1]).toContain('<dt>Minutes</dt><dd>Approved</dd>');
    // No start time, place or attendance was recorded for this meeting.
    expect(details![1]).not.toContain('<dt>Time</dt>');
    expect(details![1]).not.toContain('<dt>Where</dt>');
    expect(details![1]).not.toContain('<dt>Attendance</dt>');
  });

  it('lists the start time and the place in the Details card when they were recorded', async () => {
    await seedMeeting({
      id: 'det2',
      status: 'approved',
      visibility: 'public',
      startTime: '7:00 PM',
      location: 'Community room',
    });
    const container = await makeContainer();
    const html = await container.renderToString(MeetingDetailPage, {
      params: { id: 'det2' },
      request: new Request('http://localhost/meetings/det2'),
    });

    const details = html.match(
      /<aside[^>]*aria-label="Meeting details"[^>]*>([\s\S]*?)<\/aside>/,
    );
    expect(details, 'a details card').not.toBeNull();
    expect(details![1]).toContain('<dt>Time</dt><dd>7:00 PM</dd>');
    expect(details![1]).toContain('<dt>Where</dt><dd>Community room</dd>');
  });

  it('lays the record out as Summary, Documents and Motions sections, in that order, each reached by an in-page link', async () => {
    await seedMeeting({
      id: 'rec1',
      status: 'approved',
      visibility: 'public',
      title: 'November Meeting',
      summaryMd: 'The board adopted the new request form.',
    });
    await getDb(env).insert(motions).values({
      id: 'mo-rec1',
      meetingId: 'rec1',
      sequence: 1,
      text: 'Adopt the request form',
      moverPersonId: null,
      secondPersonId: null,
      outcome: 'passed',
      createdBy: 'u1',
      createdAt: now,
      updatedAt: now,
    });
    const container = await makeContainer();
    const html = await container.renderToString(MeetingDetailPage, {
      params: { id: 'rec1' },
      request: new Request('http://localhost/meetings/rec1'),
    });

    const nav = html.match(
      /<nav[^>]*aria-label="Meeting record"[^>]*>([\s\S]*?)<\/nav>/,
    );
    expect(nav, 'an in-page nav names the record').not.toBeNull();
    expect([...nav![1].matchAll(/href="(#[a-z]+)"/g)].map((m) => m[1])).toEqual(
      ['#summary', '#documents', '#motions'],
    );

    const sections = [
      ...html.matchAll(
        /<section[^>]*\bid="([a-z]+)"[^>]*>([\s\S]*?)<\/section>/g,
      ),
    ].map(([, id, inner]) => ({ id, inner }));
    expect(sections.map((s) => s.id)).toEqual([
      'summary',
      'documents',
      'motions',
    ]);
    expect(sections[0].inner).toMatch(/<h2[^>]*>Summary<\/h2>/);
    expect(sections[0].inner).toContain(
      'The board adopted the new request form.',
    );
    expect(sections[1].inner).toMatch(/<h2[^>]*>Documents<\/h2>/);
    expect(sections[2].inner).toMatch(/<h2[^>]*>Motions<\/h2>/);
    expect(sections[2].inner).toContain('Adopt the request form');
    // The band's status line says where the record stands.
    expect(html).toMatch(
      /<div class="page-band__status">[\s\S]*?Minutes approved[\s\S]*?<\/div>/,
    );
  });

  it('says so in the Summary and Documents sections when a meeting has neither', async () => {
    await seedMeeting({
      id: 'rec2',
      status: 'approved',
      visibility: 'public',
      title: 'Bare Meeting',
    });
    const container = await makeContainer();
    const html = await container.renderToString(MeetingDetailPage, {
      params: { id: 'rec2' },
      request: new Request('http://localhost/meetings/rec2'),
    });
    expect(html).toContain('No summary was written for this meeting.');
    expect(html).toContain('No documents are attached to this meeting.');
    expect(html).toContain('No motions were recorded at this meeting.');
  });

  it('lists the minutes under Documents, linking to the file', async () => {
    await getDb(env).insert(documents).values({
      id: 'doc-min1',
      title: 'Minutes, November 2026',
      category: 'Minutes',
      visibility: 'public',
      r2Key: 'documents/doc-min1/minutes.pdf',
      filename: 'minutes.pdf',
      sizeBytes: 1024,
      contentType: 'application/pdf',
      uploadedAt: now,
      updatedAt: now,
    });
    await seedMeeting({
      id: 'rec3',
      status: 'approved',
      visibility: 'public',
      title: 'Minuted Meeting',
      documentId: 'doc-min1',
    });
    const container = await makeContainer();
    const html = await container.renderToString(MeetingDetailPage, {
      params: { id: 'rec3' },
      request: new Request('http://localhost/meetings/rec3'),
    });
    const documentsSection = html.match(
      /<section[^>]*\bid="documents"[^>]*>([\s\S]*?)<\/section>/,
    );
    expect(documentsSection![1]).toMatch(
      /<a[^>]*href="\/api\/files\/doc-min1"[^>]*>[\s\S]*Minutes[\s\S]*<\/a>/,
    );
    expect(html).not.toContain('No documents are attached to this meeting.');
  });

  // #731: the minutes link used to name the document whatever its tier, so a
  // visitor on a public meeting could be sent to board-only minutes and a
  // 404. An attachment the caller can't read is now left out.
  it("leaves out minutes above the caller's tier, so no link leads to a 404", async () => {
    await seedDocument('doc-closed', 'Closed-session minutes', 'board');
    await seedMeeting({
      id: 'rec4',
      status: 'approved',
      visibility: 'public',
      title: 'Minuted Meeting',
      documentId: 'doc-closed',
    });
    const container = await makeContainer();
    const visitorHtml = await container.renderToString(MeetingDetailPage, {
      params: { id: 'rec4' },
      request: new Request('http://localhost/meetings/rec4'),
    });
    expect(visitorHtml).not.toContain('/api/files/doc-closed');
    expect(visitorHtml).not.toContain('Closed-session minutes');
    expect(findDocumentsSection(visitorHtml)![1]).toContain(
      'No documents are attached to this meeting.',
    );

    const boardHtml = await container.renderToString(MeetingDetailPage, {
      params: { id: 'rec4' },
      locals: {
        authContext: callerContext('b', 'board', []),
      } as unknown as App.Locals,
      request: new Request('http://localhost/meetings/rec4'),
    });
    expect(boardHtml).toContain('href="/api/files/doc-closed"');
    expect(boardHtml).toContain('Closed-session minutes');
  });

  // The one file-type mapping (#733): each attachment says what it is, and
  // only a file the browser can show offers Open; the rest download.
  it('says what type each attachment is, offering Open only for PDF and text', async () => {
    await seedDocument('doc-pdf', 'March agenda', 'public');
    await seedDocument(
      'doc-word',
      'Landscaping bid',
      'public',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
    await seedMeeting({
      id: 'typed1',
      status: 'draft',
      visibility: 'public',
      title: 'Typed Meeting',
    });
    await getDb(env)
      .insert(meetingDocuments)
      .values([
        {
          meetingId: 'typed1',
          documentId: 'doc-pdf',
          role: 'agenda',
          position: 0,
        },
        {
          meetingId: 'typed1',
          documentId: 'doc-word',
          role: 'supporting',
          position: 1,
        },
      ]);
    const container = await makeContainer();
    const html = await container.renderToString(MeetingDetailPage, {
      params: { id: 'typed1' },
      request: new Request('http://localhost/meetings/typed1'),
    });
    const section = findDocumentsSection(html)![2];
    // Each row is one link; find it by its href with includes.
    const row = (id: string) =>
      [...section.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)]
        .map(([link]) => link)
        .find((link) => link.includes(`href="/api/files/${id}"`)) ?? '';
    expect(row('doc-pdf')).toContain('PDF');
    expect(row('doc-pdf')).toMatch(/>Open<\/span>/);
    expect(row('doc-pdf')).toContain('target="_blank"');
    expect(row('doc-word')).toContain('Word document');
    expect(row('doc-word')).toMatch(/>Download<\/span>/);
    expect(row('doc-word')).toContain('download=""');
    expect(row('doc-word')).not.toContain('target="_blank"');
  });

  it("lists the attachments by role on a meeting not yet held, leaving out the ones above the caller's tier and the Minutes", async () => {
    await seedDocument('doc-agenda', 'November agenda', 'public');
    await seedDocument('doc-report', 'October treasurer report', 'homeowner');
    await seedDocument('doc-form', 'Fence request form', 'public');
    await seedDocument('doc-old-minutes', 'Draft minutes', 'public');
    await seedMeeting({
      id: 'upcoming1',
      status: 'draft',
      visibility: 'public',
      title: 'Upcoming Meeting',
    });
    await getDb(env)
      .insert(meetingDocuments)
      .values([
        {
          meetingId: 'upcoming1',
          documentId: 'doc-agenda',
          role: 'agenda',
          position: 0,
        },
        {
          meetingId: 'upcoming1',
          documentId: 'doc-report',
          role: 'treasurers_report',
          position: 1,
        },
        {
          meetingId: 'upcoming1',
          documentId: 'doc-old-minutes',
          role: 'minutes',
          position: 2,
        },
        {
          meetingId: 'upcoming1',
          documentId: 'doc-form',
          role: 'supporting',
          position: 3,
        },
      ]);
    const container = await makeContainer();
    const html = await container.renderToString(MeetingDetailPage, {
      params: { id: 'upcoming1' },
      request: new Request('http://localhost/meetings/upcoming1'),
    });
    const section = findDocumentsSection(html)![2];
    const links = [...section.matchAll(/href="\/api\/files\/([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(links).toEqual(['doc-agenda', 'doc-form']);
    expect(section).toMatch(/Agenda[\s\S]*November agenda/);
    expect(section).toMatch(/Supporting document[\s\S]*Fence request form/);
    expect(html).not.toContain('October treasurer report');
    expect(html).not.toContain('Draft minutes');
  });

  it('says no documents have been posted on a meeting with none', async () => {
    await seedMeeting({
      id: 'upcoming2',
      status: 'draft',
      visibility: 'public',
    });
    const container = await makeContainer();
    const html = await container.renderToString(MeetingDetailPage, {
      params: { id: 'upcoming2' },
      request: new Request('http://localhost/meetings/upcoming2'),
    });
    expect(findDocumentsSection(html)![2]).toContain(
      'No documents have been posted yet.',
    );
  });

  it("lists every attachment in the board's order once approved, the Minutes among them", async () => {
    await seedDocument('doc-agenda', 'November agenda', 'public');
    await seedDocument('doc-minutes', 'November minutes', 'public');
    await seedMeeting({
      id: 'rec5',
      status: 'approved',
      visibility: 'public',
      title: 'Approved Meeting',
    });
    await getDb(env)
      .insert(meetingDocuments)
      .values([
        {
          meetingId: 'rec5',
          documentId: 'doc-agenda',
          role: 'agenda',
          position: 0,
        },
        {
          meetingId: 'rec5',
          documentId: 'doc-minutes',
          role: 'minutes',
          position: 1,
        },
      ]);
    const container = await makeContainer();
    const html = await container.renderToString(MeetingDetailPage, {
      params: { id: 'rec5' },
      request: new Request('http://localhost/meetings/rec5'),
    });
    const section = findDocumentsSection(html)![1];
    const links = [...section.matchAll(/href="\/api\/files\/([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(links).toEqual(['doc-agenda', 'doc-minutes']);
    // One Documents section on the page, the record's.
    expect(html.match(/id="documents"/g)).toHaveLength(1);
  });

  it('renders a recorded tally instead of "Vote not recorded" once votes exist', async () => {
    await seedMeeting({
      id: 'pub2',
      status: 'approved',
      visibility: 'public',
      title: 'October Meeting',
    });
    await getDb(env).insert(motions).values({
      id: 'mo2',
      meetingId: 'pub2',
      sequence: 1,
      text: 'Approve the vendor contract',
      moverPersonId: null,
      secondPersonId: null,
      outcome: 'passed',
      createdBy: 'u1',
      createdAt: now,
      updatedAt: now,
    });
    await seedPeopleRows({
      id: 'p1',
      fullName: 'A. Reyes',
      userId: null,
      createdAt: now,
      updatedAt: now,
    });
    await getDb(env)
      .insert(boardVotes)
      .values({ id: 'v1', motionId: 'mo2', personId: 'p1', choice: 'yes' });
    const container = await makeContainer();
    const html = await container.renderToString(MeetingDetailPage, {
      params: { id: 'pub2' },
      request: new Request('http://localhost/meetings/pub2'),
    });
    expect(html).not.toContain('Vote not recorded');
    expect(html).toContain('1 yes');
  });

  it('renders no attendance or quorum text when no attendance rows exist, even with quorumRequired set', async () => {
    await seedMeeting({
      id: 'pub3',
      status: 'approved',
      visibility: 'public',
      title: 'November Meeting',
      quorumRequired: 2,
    });
    const container = await makeContainer();
    const html = await container.renderToString(MeetingDetailPage, {
      params: { id: 'pub3' },
      request: new Request('http://localhost/meetings/pub3'),
    });
    // No attendance rows were seeded — the normal state when a board pastes
    // minutes and approves them. Absence of data is not evidence of an empty
    // room, so this must render nothing about attendance or quorum, never a
    // fabricated "0 of 0" line or a quorum verdict.
    expect(html).not.toContain('board members present');
    expect(html).not.toContain('quorum');
  });

  it('derives the present/total count from real seeded attendance rows, pinning both quorum branches', async () => {
    // Every other test in this file leaves board_attendance empty, so
    // `attendance.filter(a => a.present).length` — the page's one piece of
    // unique computation, not exercised anywhere in the fetchMeetingRecordFor
    // helper tests either — was otherwise untested. Two of three present,
    // checked against two different quorum thresholds so both the "met" and
    // "not met" comparison branches are pinned, not just one.
    const db = getDb(env);
    await seedPeopleRows([
      {
        id: 'p1',
        fullName: 'A. Reyes',
        userId: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'p2',
        fullName: 'B. Ortiz',
        userId: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'p3',
        fullName: 'C. Kim',
        userId: null,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await seedMeeting({
      id: 'quorum-not-met',
      status: 'approved',
      visibility: 'public',
      title: 'Quorum Not Met Meeting',
      quorumRequired: 3,
    });
    await db.insert(boardAttendance).values([
      { id: 'a1', meetingId: 'quorum-not-met', personId: 'p1', present: true },
      { id: 'a2', meetingId: 'quorum-not-met', personId: 'p2', present: true },
      {
        id: 'a3',
        meetingId: 'quorum-not-met',
        personId: 'p3',
        present: false,
      },
    ]);
    const container = await makeContainer();
    const notMetHtml = await container.renderToString(MeetingDetailPage, {
      params: { id: 'quorum-not-met' },
      request: new Request('http://localhost/meetings/quorum-not-met'),
    });
    expect(notMetHtml).toContain('2 of 3 board members present');
    expect(notMetHtml).toContain('quorum of 3 not met');

    // Same 2-of-3 attendance, a lower threshold — the "met" branch.
    await seedMeeting({
      id: 'quorum-met',
      status: 'approved',
      visibility: 'public',
      title: 'Quorum Met Meeting',
      quorumRequired: 2,
    });
    await db.insert(boardAttendance).values([
      { id: 'a4', meetingId: 'quorum-met', personId: 'p1', present: true },
      { id: 'a5', meetingId: 'quorum-met', personId: 'p2', present: true },
      { id: 'a6', meetingId: 'quorum-met', personId: 'p3', present: false },
    ]);
    const metHtml = await container.renderToString(MeetingDetailPage, {
      params: { id: 'quorum-met' },
      request: new Request('http://localhost/meetings/quorum-met'),
    });
    expect(metHtml).toContain('2 of 3 board members present');
    expect(metHtml).toContain('quorum of 2 met');
    // Make sure that isn't a false-positive substring match against "not met".
    expect(metHtml).not.toContain('not met');
  });

  it('says nothing about attendance or quorum when quorumRequired is null and no attendance rows exist', async () => {
    await seedMeeting({
      id: 'pub4',
      status: 'approved',
      visibility: 'public',
      title: 'December Meeting',
      quorumRequired: null,
    });
    const container = await makeContainer();
    const html = await container.renderToString(MeetingDetailPage, {
      params: { id: 'pub4' },
      request: new Request('http://localhost/meetings/pub4'),
    });
    expect(html).not.toContain('board members present');
    expect(html).not.toContain('quorum');
  });

  it('says nothing about attendance or quorum for a member-body meeting, even with attendance rows and quorumRequired set', async () => {
    // MeetingsManager only records attendance/motions for body: 'board'
    // meetings — member meetings show a "future release" note instead — but
    // a member-body meeting is still creatable, approvable, and publishable
    // in this PR. The public page must not hardcode "board members" copy for
    // a body it has no real attendance model for, even if stray attendance
    // rows exist (e.g. left over from the meeting being re-typed as member).
    const db = getDb(env);
    await seedPeopleRows({
      id: 'p1',
      fullName: 'A. Reyes',
      userId: null,
      createdAt: now,
      updatedAt: now,
    });
    await seedMeeting({
      id: 'member1',
      status: 'approved',
      visibility: 'public',
      title: 'Annual Member Meeting',
      quorumRequired: 2,
      body: 'member',
    });
    await db.insert(boardAttendance).values({
      id: 'a1',
      meetingId: 'member1',
      personId: 'p1',
      present: true,
    });
    const container = await makeContainer();
    const html = await container.renderToString(MeetingDetailPage, {
      params: { id: 'member1' },
      request: new Request('http://localhost/meetings/member1'),
    });
    expect(html).toContain('Annual Member Meeting');
    expect(html).not.toContain('board members present');
    expect(html).not.toContain('quorum');
  });

  it('renders the weighted votes-represented line and quorum verdict for a member meeting', async () => {
    const db = getDb(env);
    await seedProperty('p1', { weight: 2, status: 'active' });
    await seedProperty('p2', { weight: 3, status: 'active' });
    await seedMeeting({
      id: 'member-quorum-met',
      status: 'approved',
      visibility: 'public',
      title: 'Annual Meeting Met',
      quorumRequired: 2,
      body: 'member',
    });
    await db.insert(memberAttendance).values([
      {
        id: 'ma1',
        meetingId: 'member-quorum-met',
        propertyId: 'p1',
        present: true,
        representedByPersonId: null,
      },
      {
        id: 'ma2',
        meetingId: 'member-quorum-met',
        propertyId: 'p2',
        present: false,
        representedByPersonId: null,
      },
    ]);
    const container = await makeContainer();
    const metHtml = await container.renderToString(MeetingDetailPage, {
      params: { id: 'member-quorum-met' },
      request: new Request('http://localhost/meetings/member-quorum-met'),
    });
    // Present weight (2, from p1 only) of totalActiveWeight (5, both active
    // lots) — "votes", never "lots", because weights make the
    // two counts differ.
    expect(metHtml).toContain('2 of 5 votes represented');
    expect(metHtml).toContain('quorum of 2 met');
    expect(metHtml).not.toContain('not met');
    expect(metHtml).not.toContain('board members present');

    await seedMeeting({
      id: 'member-quorum-not-met',
      status: 'approved',
      visibility: 'public',
      title: 'Annual Meeting Not Met',
      quorumRequired: 4,
      body: 'member',
    });
    await db.insert(memberAttendance).values([
      {
        id: 'ma3',
        meetingId: 'member-quorum-not-met',
        propertyId: 'p1',
        present: true,
        representedByPersonId: null,
      },
      {
        id: 'ma4',
        meetingId: 'member-quorum-not-met',
        propertyId: 'p2',
        present: false,
        representedByPersonId: null,
      },
    ]);
    const notMetHtml = await container.renderToString(MeetingDetailPage, {
      params: { id: 'member-quorum-not-met' },
      request: new Request('http://localhost/meetings/member-quorum-not-met'),
    });
    expect(notMetHtml).toContain('2 of 5 votes represented');
    expect(notMetHtml).toContain('quorum of 4 not met');
  });

  it('renders no attendance or quorum text for a member meeting with no member attendance rows', async () => {
    await seedProperty('p1', { weight: 2, status: 'active' });
    await seedMeeting({
      id: 'member-no-attendance',
      status: 'approved',
      visibility: 'public',
      title: 'Member Meeting No Attendance',
      quorumRequired: 2,
      body: 'member',
    });
    const container = await makeContainer();
    const html = await container.renderToString(MeetingDetailPage, {
      params: { id: 'member-no-attendance' },
      request: new Request('http://localhost/meetings/member-no-attendance'),
    });
    // No memberAttendance rows were seeded — absence of data is not evidence
    // of an empty room, same rule as the board-meeting case above.
    expect(html).not.toContain('votes represented');
    expect(html).not.toContain('quorum');
  });

  it('renders per-property votes and the weighted tally for a member motion, never the owner names behind them', async () => {
    const db = getDb(env);
    await seedProperty('p1', { weight: 2, status: 'active' });
    await seedProperty('p2', { weight: 1, status: 'active' });
    await seedPersonFor('o1', 'p1', 'A. Reyes');
    await seedPersonFor('o2', 'p2', 'B. Ortiz');
    await seedMeeting({
      id: 'member-motion',
      status: 'approved',
      visibility: 'public',
      title: 'Member Motion Meeting',
      body: 'member',
    });
    await getDb(env).insert(motions).values({
      id: 'mmo1',
      meetingId: 'member-motion',
      sequence: 1,
      text: 'Approve the special assessment',
      moverPersonId: null,
      secondPersonId: null,
      outcome: 'passed',
      createdBy: 'u1',
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(memberVotes).values([
      {
        id: 'mv1',
        motionId: 'mmo1',
        propertyId: 'p1',
        castByPersonId: 'o1',
        weight: 2,
        choice: 'yes',
      },
      {
        id: 'mv2',
        motionId: 'mmo1',
        propertyId: 'p2',
        castByPersonId: null,
        weight: 1,
        choice: 'no',
      },
    ]);
    // A representedByName on the same p2 row, from a different owner, so
    // this test also pins that this attendance-side name never leaks —
    // castByName and representedByName are both on the payload
    // fetchMeetingRecordFor returns; only the template not interpolating them
    // keeps them off the page, and that's the invariant this test exists
    // to guard.
    await db.insert(memberAttendance).values([
      {
        id: 'ma1',
        meetingId: 'member-motion',
        propertyId: 'p2',
        present: true,
        representedByPersonId: 'o2',
      },
    ]);
    const container = await makeContainer();
    const html = await container.renderToString(MeetingDetailPage, {
      params: { id: 'member-motion' },
      request: new Request('http://localhost/meetings/member-motion'),
    });
    expect(html).toContain('Approve the special assessment');
    expect(html).not.toContain('Vote not recorded');
    // The weighted tally: 2 yes (from p1's weight-2 vote), 1 no.
    expect(html).toContain('2 yes');
    expect(html).toContain('1 no');
    // Per-property votes, not per-person roll call.
    expect(html).toContain('p1 Ashebrook Lane');
    expect(html).toContain('p2 Ashebrook Lane');
    // No resident names published — the whole privacy story this branch
    // rests on. castByName ('A. Reyes', cast on p1's vote) and
    // representedByName ('B. Ortiz', representing p2's attendance) are
    // both present on the fetchMeetingRecordFor payload; neither may reach the
    // rendered HTML.
    expect(html).not.toContain('A. Reyes');
    expect(html).not.toContain('B. Ortiz');
  });

  it('renders "Vote not recorded" for a member motion with no member votes', async () => {
    await seedProperty('p1', { weight: 1, status: 'active' });
    await seedMeeting({
      id: 'member-motion-novotes',
      status: 'approved',
      visibility: 'public',
      title: 'Member Motion No Votes',
      body: 'member',
    });
    await getDb(env).insert(motions).values({
      id: 'mmo2',
      meetingId: 'member-motion-novotes',
      sequence: 1,
      text: 'Approve the reserve study',
      moverPersonId: null,
      secondPersonId: null,
      outcome: 'passed',
      createdBy: 'u1',
      createdAt: now,
      updatedAt: now,
    });
    const container = await makeContainer();
    const html = await container.renderToString(MeetingDetailPage, {
      params: { id: 'member-motion-novotes' },
      request: new Request('http://localhost/meetings/member-motion-novotes'),
    });
    expect(html).toContain('Approve the reserve study');
    expect(html).toContain('Vote not recorded');
  });
});
