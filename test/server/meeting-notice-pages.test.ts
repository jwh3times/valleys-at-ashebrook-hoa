// A page for every meeting (#730, ADR 0031): `/meetings/[id]` renders every
// meeting at the caller's tier, whatever its status, as Upcoming, Held or
// Minutes approved by Association Day. Its Meeting Notice shows in every
// state; its Meeting Record only once the minutes are approved, a board
// admin's view included. Rendered through the Astro Container API in the
// Workers pool, the seam `meeting-pages.test.ts` uses.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import * as fx from './fixtures';
import MeetingsPage from '../../src/pages/meetings.astro';
import MeetingDetailPage from '../../src/pages/meetings/[id].astro';
import NotFoundPage from '../../src/pages/404.astro';
import { callerContext } from './caller-context';
import { associationDateIso } from '../../src/lib/format';
import type { AuthContext } from '../../src/server/authz/guards';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});
beforeEach(fx.truncateAll);

/** `n` days from `iso`, as YYYY-MM-DD. */
function daysFrom(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const today = associationDateIso();

/** The caller classes the permission matrix uses; a visitor has no context. */
const tenant: AuthContext = {
  ...callerContext('t', 'visitor', []),
  capabilities: new Set(['tenant']),
};
const CALLERS: Record<string, AuthContext | undefined> = {
  visitor: undefined,
  'signed-in unverified': callerContext('u', 'visitor', []),
  tenant,
  'verified homeowner': callerContext('h', 'homeowner', ['lot-1']),
  'board admin with no Lot': callerContext('b', 'board', []),
};
const HOMEOWNER = CALLERS['verified homeowner'];
const BOARD = CALLERS['board admin with no Lot'];

async function container() {
  const c = await AstroContainer.create();
  c.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  c.insertPageRoute('/404', NotFoundPage);
  return c;
}

async function meetingPage(id: string, caller?: AuthContext) {
  const res = await (
    await container()
  ).renderToResponse(MeetingDetailPage, {
    params: { id },
    ...(caller
      ? { locals: { authContext: caller } as unknown as App.Locals }
      : {}),
    request: new Request(`http://localhost/meetings/${id}`),
  });
  return { status: res.status, html: collapsed(await res.text()) };
}

async function meetingsPage(caller?: AuthContext) {
  const html = await (
    await container()
  ).renderToString(MeetingsPage, {
    ...(caller
      ? { locals: { authContext: caller } as unknown as App.Locals }
      : {}),
    request: new Request('http://localhost/meetings'),
  });
  return collapsed(html);
}

/**
 * Whitespace collapsed to single spaces, so "1 motion" and "Next: Nov 11"
 * are checked as a reader sees them, never glued by a template line break
 * (docs/agents/verification.md, "Assert spacing on collapsed whitespace").
 */
function collapsed(html: string): string {
  return html.replace(/\s+/g, ' ');
}

function details(html: string): string {
  const card = html.match(
    /<aside[^>]*aria-label="Meeting details"[^>]*>([\s\S]*?)<\/aside>/,
  );
  expect(card, 'a details card').not.toBeNull();
  return card![1];
}

/** The text of the band's status line. */
function status(html: string): string {
  const line = html.match(/class="page-band__status"[^>]*>([\s\S]*?)<\/div>/);
  expect(line, 'a status line').not.toBeNull();
  // Read the text nodes rather than deleting tags: the badge's markup is the
  // page's own, and joining its text is all the assertion needs.
  const texts = [...`>${line![1]}<`.matchAll(/>([^<]*)</g)].map((m) => m[1]);
  return texts.join('').trim();
}

describe('/meetings/[id] in each state', () => {
  it("marks a meeting on today's date Upcoming and shows its notice, the agenda as a numbered list", async () => {
    await fx.seedMeeting('m', {
      body: 'board',
      kind: 'regular',
      date: today,
      title: 'Board meeting',
      startTime: '7:00 PM',
      location: 'Clubhouse',
      agenda: 'Call to order\n  Budget review  \n\nAdjournment',
      summaryMd: 'Typed ahead of the meeting',
      visibility: 'public',
    });
    const { status: code, html } = await meetingPage('m');
    expect(code).toBe(200);
    expect(status(html)).toBe('Upcoming');
    expect(html).toContain('Board meeting');
    expect(html).toMatch(
      /<ol class="detail-page__agenda">\s*<li>Call to order<\/li>\s*<li>Budget review<\/li>\s*<li>Adjournment<\/li>\s*<\/ol>/,
    );
    const card = details(html);
    expect(card).toContain('<dt>Time</dt><dd>7:00 PM</dd>');
    expect(card).toContain('<dt>Where</dt><dd>Clubhouse</dd>');
    expect(card).toContain('<dt>Type</dt><dd>Board regular meeting</dd>');
    // Nothing about minutes before the meeting has been held.
    expect(card).not.toContain('<dt>Minutes</dt>');
    expect(html).not.toContain('Typed ahead of the meeting');
  });

  it('says when no agenda has been posted', async () => {
    await fx.seedMeeting('m', { date: today, visibility: 'public' });
    const { html } = await meetingPage('m');
    expect(html).toContain('No agenda has been posted yet.');
    expect(html).not.toContain('class="detail-page__agenda"');
  });

  it('marks a draft meeting Held from the day after its date, its minutes not yet approved', async () => {
    await fx.seedMeeting('m', {
      date: daysFrom(today, -1),
      visibility: 'public',
    });
    const { html } = await meetingPage('m');
    expect(status(html)).toBe('Held');
    expect(details(html)).toContain(
      '<dt>Minutes</dt><dd>Not yet approved</dd>',
    );
  });

  it('never shows the record before the minutes are approved, to a board admin either', async () => {
    await fx.seedMeeting('m', {
      body: 'board',
      date: daysFrom(today, -1),
      summaryMd: 'What the board discussed',
      quorumRequired: 3,
      visibility: 'board',
    });
    await fx.seedMotion('mo', 'm', { text: 'Approve the budget' });
    const { status: code, html } = await meetingPage('m', BOARD);
    expect(code).toBe(200);
    expect(status(html)).toBe('Held');
    expect(html).not.toContain('What the board discussed');
    expect(html).not.toContain('Approve the budget');
    expect(html).not.toContain('Meeting record');
    expect(html).not.toContain('<dt>Attendance</dt>');
    expect(html).toContain(
      'The record of this meeting appears here once its minutes are approved.',
    );
  });

  it('shows the record once the minutes are approved, with the day they were approved', async () => {
    await fx.seedMeeting('m', {
      body: 'board',
      date: '2026-11-11',
      summaryMd: 'What the board discussed',
      status: 'approved',
      approvedAt: new Date('2026-12-09T17:00:00Z'),
      visibility: 'public',
    });
    await fx.seedMotion('mo', 'm', { text: 'Approve the budget' });
    const { html } = await meetingPage('m');
    expect(status(html)).toBe('Minutes approved');
    expect(html).toContain('What the board discussed');
    expect(html).toContain('Approve the budget');
    expect(details(html)).toContain(
      '<dt>Minutes</dt><dd>Approved December 9, 2026</dd>',
    );
  });

  it('links the approval to the approving meeting only when that meeting renders for the caller', async () => {
    await fx.seedMeeting('later', {
      body: 'board',
      date: '2026-12-09',
      visibility: 'homeowner',
    });
    await fx.seedMotion('approving', 'later');
    await fx.seedMeeting('m', {
      body: 'board',
      date: '2026-11-11',
      status: 'approved',
      approvedAt: new Date('2026-12-09T17:00:00Z'),
      approvedByMotionId: 'approving',
      visibility: 'public',
    });

    const homeowner = details((await meetingPage('m', HOMEOWNER)).html);
    expect(homeowner).toMatch(
      /<dt>Minutes<\/dt><dd><a href="\/meetings\/later">Approved December 9, 2026<\/a><\/dd>/,
    );
    const visitor = details((await meetingPage('m')).html);
    expect(visitor).toContain(
      '<dt>Minutes</dt><dd>Approved December 9, 2026</dd>',
    );
    expect(visitor).not.toContain('/meetings/later');
  });
});

describe('/meetings/[id] at each tier', () => {
  const RENDERS: Record<string, Record<string, boolean>> = {
    homeowner: {
      visitor: false,
      'signed-in unverified': false,
      tenant: false,
      'verified homeowner': true,
      'board admin with no Lot': true,
    },
    board: {
      visitor: false,
      'signed-in unverified': false,
      tenant: false,
      'verified homeowner': false,
      'board admin with no Lot': true,
    },
  };

  for (const [tier, expected] of Object.entries(RENDERS)) {
    for (const state of ['upcoming', 'held', 'approved'] as const) {
      it(`renders a ${state} ${tier}-tier meeting only to the callers that tier admits, and 404s it for the rest`, async () => {
        await fx.seedMeeting('m', {
          title: 'Tiered meeting',
          date: state === 'upcoming' ? daysFrom(today, 3) : '2026-01-10',
          status: state === 'approved' ? 'approved' : 'draft',
          visibility: tier,
        });
        const codes: Record<string, number> = {};
        for (const [name, caller] of Object.entries(CALLERS)) {
          const { status: code, html } = await meetingPage('m', caller);
          codes[name] = code;
          if (code === 404) {
            expect(html).toContain('Page not found');
            expect(html).not.toContain('Tiered meeting');
          }
        }
        expect(codes).toEqual(
          Object.fromEntries(
            Object.entries(expected).map(([name, shown]) => [
              name,
              shown ? 200 : 404,
            ]),
          ),
        );
      });
    }
  }

  it('404s a meeting that does not exist', async () => {
    const { status: code, html } = await meetingPage('missing', BOARD);
    expect(code).toBe(404);
    expect(html).toContain('Page not found');
  });
});

describe('/meetings/[id] previous and next', () => {
  async function seedBoardRun() {
    await fx.seedMeeting('oct', {
      body: 'board',
      date: '2026-10-14',
      visibility: 'public',
    });
    await fx.seedMeeting('nov', {
      body: 'board',
      date: '2026-11-11',
      visibility: 'public',
    });
    await fx.seedMeeting('dec', {
      body: 'board',
      date: '2026-12-09',
      visibility: 'public',
    });
    // A member meeting between them is another body's, never a neighbor.
    await fx.seedMeeting('member-nov', {
      body: 'member',
      date: '2026-11-20',
      visibility: 'public',
    });
  }

  it('links the nearest meeting of the same body each way, labelled with its short date', async () => {
    await seedBoardRun();
    const { html } = await meetingPage('nov');
    expect(html).toMatch(
      /<a[^>]*href="\/meetings\/oct"[^>]*> ?<span aria-hidden="true">←<\/span> Previous: Oct 14 ?<\/a>/,
    );
    expect(html).toMatch(
      /<a[^>]*href="\/meetings\/dec"[^>]*> ?Next: Dec 9 <span aria-hidden="true">→<\/span> ?<\/a>/,
    );
    expect(html).not.toContain('/meetings/member-nov');
  });

  it('skips a meeting the caller cannot see, and never links to a page that would 404', async () => {
    await seedBoardRun();
    await fx.seedMeeting('nov-board-only', {
      body: 'board',
      date: '2026-11-25',
      visibility: 'board',
    });
    const visitor = (await meetingPage('nov')).html;
    expect(visitor).not.toContain('/meetings/nov-board-only');
    expect(visitor).toMatch(/href="\/meetings\/dec"/);
    const board = (await meetingPage('nov', BOARD)).html;
    expect(board).toMatch(
      /<a[^>]*href="\/meetings\/nov-board-only"[^>]*>Next: Nov 25/,
    );

    // Every previous or next link a caller is shown renders for that caller.
    for (const caller of Object.values(CALLERS)) {
      for (const id of ['oct', 'nov', 'dec', 'nov-board-only']) {
        const page = await meetingPage(id, caller);
        if (page.status !== 200) continue;
        const linked = [
          ...page.html.matchAll(
            /<a[^>]*href="\/meetings\/([^"]+)"[^>]*>(?:[^<]|<span[^>]*>[^<]*<\/span>)*(?:Previous|Next):/g,
          ),
        ].map((m) => m[1]);
        for (const target of linked)
          expect((await meetingPage(target, caller)).status).toBe(200);
      }
    }
  });

  it('orders two meetings on the same day by when they were created', async () => {
    await fx.seedMeeting('first', {
      body: 'board',
      date: '2026-11-11',
      visibility: 'public',
      createdAt: new Date('2026-11-01T10:00:00Z'),
    });
    await fx.seedMeeting('second', {
      body: 'board',
      date: '2026-11-11',
      visibility: 'public',
      createdAt: new Date('2026-11-02T10:00:00Z'),
    });
    expect((await meetingPage('first')).html).toMatch(
      /href="\/meetings\/second"[^>]*>Next: Nov 11/,
    );
    expect((await meetingPage('second')).html).toMatch(
      /href="\/meetings\/first"[^>]*>[\s\S]*?Previous: Nov 11/,
    );
  });

  it('orders two meetings created in the same instant on the same day by id, each linking the other', async () => {
    const createdAt = new Date('2026-11-01T10:00:00Z');
    for (const id of ['twin-a', 'twin-b'])
      await fx.seedMeeting(id, {
        body: 'board',
        date: '2026-11-11',
        visibility: 'public',
        createdAt,
      });
    const a = (await meetingPage('twin-a')).html;
    expect(a).toMatch(/href="\/meetings\/twin-b"[^>]*>Next: Nov 11/);
    expect(a).not.toContain('Previous:');
    const b = (await meetingPage('twin-b')).html;
    expect(b).toMatch(
      /href="\/meetings\/twin-a"[^>]*>[\s\S]*?Previous: Nov 11/,
    );
    expect(b).not.toContain('Next:');
  });

  it('hides a direction with nothing in it, and both when a meeting stands alone', async () => {
    await seedBoardRun();
    const oct = (await meetingPage('oct')).html;
    expect(oct).not.toContain('Previous:');
    expect(oct).toContain('Next: Nov 11');
    const dec = (await meetingPage('dec')).html;
    expect(dec).toContain('Previous: Nov 11');
    expect(dec).not.toContain('Next:');
    const alone = (await meetingPage('member-nov')).html;
    expect(alone).not.toContain('Previous:');
    expect(alone).not.toContain('Next:');
    // Nothing to link draws no empty space at the band's far end.
    expect(alone).not.toContain('page-band__aside');
  });
});

describe('/meetings', () => {
  it('lists upcoming meetings first, soonest first, then past meetings newest first with their state', async () => {
    await fx.seedMeeting('far', {
      title: 'Far meeting',
      date: daysFrom(today, 10),
      visibility: 'public',
    });
    await fx.seedMeeting('soon', {
      title: 'Soon meeting',
      date: today,
      visibility: 'public',
    });
    await fx.seedMeeting('held', {
      title: 'Held meeting',
      date: daysFrom(today, -1),
      visibility: 'public',
    });
    await fx.seedMeeting('approved', {
      title: 'Approved meeting',
      date: '2026-01-10',
      status: 'approved',
      visibility: 'public',
    });
    await fx.seedMotion('mo-held', 'held');
    await fx.seedMotion('mo-approved', 'approved');

    const html = await meetingsPage();
    const at = (s: string) => {
      const i = html.indexOf(s);
      if (i === -1) throw new Error(`/meetings does not contain ${s}`);
      return i;
    };
    expect(at('>Upcoming</h2>')).toBeLessThan(at('Soon meeting'));
    expect(at('Soon meeting')).toBeLessThan(at('Far meeting'));
    expect(at('Far meeting')).toBeLessThan(at('>Past meetings</h2>'));
    expect(at('>Past meetings</h2>')).toBeLessThan(at('Held meeting'));
    expect(at('Held meeting')).toBeLessThan(at('Approved meeting'));

    // A row is its link, from its href to the link's end.
    const row = (id: string) => {
      const start = html.indexOf(`href="/meetings/${id}"`);
      if (start === -1) throw new Error(`/meetings has no row for ${id}`);
      return html.slice(start, html.indexOf('</a>', start));
    };
    expect(row('held')).toMatch(/>Held</);
    expect(row('approved')).toMatch(/>Minutes approved</);
    // The motion count is the record's, so it waits for approval too.
    expect(row('approved')).toContain('1 motion');
    expect(row('held')).not.toMatch(/motion/);
    expect(row('soon')).not.toMatch(/motion/);
    expect(html).toMatch(
      /class="list-page__count"[^>]*>[\s\S]*?4 meetings<\/strong>/,
    );
  });

  it('leaves out the Upcoming group when nothing is upcoming', async () => {
    await fx.seedMeeting('held', {
      date: daysFrom(today, -1),
      visibility: 'public',
    });
    const html = await meetingsPage();
    expect(html).not.toContain('>Upcoming</h2>');
    expect(html).toContain('>Past meetings</h2>');
  });

  it("lists only the meetings at the caller's tier", async () => {
    await fx.seedMeeting('owners', {
      title: 'Homeowner meeting',
      date: daysFrom(today, 2),
      visibility: 'homeowner',
    });
    await fx.seedMeeting('board', {
      title: 'Board-only meeting',
      date: daysFrom(today, 2),
      visibility: 'board',
    });
    const seen: Record<string, string[]> = {};
    for (const [name, caller] of Object.entries(CALLERS)) {
      const html = await meetingsPage(caller);
      seen[name] = ['Homeowner meeting', 'Board-only meeting'].filter((t) =>
        html.includes(t),
      );
    }
    expect(seen).toEqual({
      visitor: [],
      'signed-in unverified': [],
      tenant: [],
      'verified homeowner': ['Homeowner meeting'],
      'board admin with no Lot': ['Homeowner meeting', 'Board-only meeting'],
    });
  });
});
