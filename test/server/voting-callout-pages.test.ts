// #741: the voting-is-open callout on home and /elections, rendered through
// the Astro Container API in the Workers runtime against seeded D1. The
// callout's wording forms are pinned in test/unit/voting-callout.test.ts;
// these tests pin who sees it, where it sits, and the response it rides on.
import { env, applyD1Migrations } from 'cloudflare:test';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import HomePage from '../../src/pages/index.astro';
import ElectionsPage from '../../src/pages/elections.astro';
import { DEFAULT_SITE_SETTINGS } from '../../src/lib/types';
import { getDb } from '../../src/server/db/client';
import {
  ballots,
  candidates,
  electionEligibility,
  elections,
  lots,
  meetings,
  memberVotes,
  motionEligibility,
  motions,
  settings,
} from '../../src/server/db/schema';
import { parties, people, ownerships } from '../../src/server/db/roster-schema';
import { users } from '../../src/server/db/auth-schema';
import { callerContext } from './caller-context';
import { seedAccountLink, seedRosterOwner } from './roster-fixtures';
import { associationDay, seedMeeting, seedMotion } from './fixtures';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

const now = new Date('2026-08-07T12:00:00Z');

beforeEach(async () => {
  const db = getDb(env);
  await db.delete(ballots);
  await db.delete(memberVotes);
  await db.delete(electionEligibility);
  await db.delete(candidates);
  await db.delete(elections);
  await db.delete(motionEligibility);
  await db.delete(motions);
  await db.delete(meetings);
  await env.DATABASE.prepare('DELETE FROM person_links').run();
  await env.DATABASE.prepare('DELETE FROM person_verifications').run();
  await db.delete(ownerships);
  await db.delete(people);
  await db.delete(parties);
  await db.delete(lots);
  await db.delete(users);
  await db.delete(settings);
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** A verified owner of lot p1, linked through the real roster. */
async function seedOwner() {
  const db = getDb(env);
  await db.insert(lots).values({
    id: 'p1',
    address: '101 Example Street',
    addressNormalized: '101 example street',
    status: 'active',
    voteWeight: 1,
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(users).values({
    id: 'u1',
    name: 'Home Owner',
    email: 'u1@example.test',
    emailVerified: true,
    role: 'homeowner',
    createdAt: now,
    updatedAt: now,
  });
  await seedRosterOwner({
    id: 'person-u1',
    propertyId: 'p1',
    fullName: 'Home Owner',
  });
  await seedAccountLink('u1', 'person-u1');
}

/** An open conducted election p1 may vote in. */
async function seedOpenElection(id = 'e1', title = '2027 board election') {
  const db = getDb(env);
  await db.insert(elections).values({
    id,
    title,
    seats: 1,
    electionDate: '2026-10-01',
    source: 'conducted',
    status: 'open',
    visibility: 'homeowner',
    createdBy: 'b',
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(candidates).values({
    id: `${id}-c1`,
    electionId: id,
    fullName: 'Candidate One',
    sequence: 1,
    votes: null,
    won: false,
    withdrawn: false,
    createdAt: now,
  });
  await db
    .insert(electionEligibility)
    .values({ electionId: id, propertyId: 'p1', weight: 1 });
}

/** An open member motion from a draft member meeting on Nov 11. */
async function seedOpenMotion() {
  await seedMeeting('mtg1', {
    body: 'member',
    kind: 'annual',
    date: '2026-11-11',
    status: 'draft',
    visibility: 'homeowner',
  });
  await seedMotion('mo1', 'mtg1', { votingState: 'open', outcome: 'tabled' });
  await getDb(env)
    .insert(motionEligibility)
    .values({ motionId: 'mo1', propertyId: 'p1', weight: 1 });
}

/** p1's ballot in e1, cast. */
async function castElectionBallot() {
  await getDb(env).insert(ballots).values({
    id: 'ballot-1',
    electionId: 'e1',
    propertyId: 'p1',
    weight: 1,
    castByPersonId: 'person-u1',
    recordedAt: now,
  });
}

const OWNER = {
  ...callerContext('u1', 'homeowner', ['p1']),
  personId: 'person-u1',
};

function localsWith(
  authContext: unknown,
  flags: { officialMode?: boolean; liveVotingEnabled?: boolean } = {},
) {
  return {
    site: {
      ...DEFAULT_SITE_SETTINGS,
      officialMode: true,
      liveVotingEnabled: true,
      ...flags,
    },
    authContext,
  } as unknown as App.Locals;
}

async function render(
  page: typeof HomePage,
  path: string,
  authContext: unknown,
  flags?: { officialMode?: boolean; liveVotingEnabled?: boolean },
) {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  const response = await container.renderToResponse(page, {
    request: new Request(`http://localhost${path}`),
    locals: localsWith(authContext, flags),
  });
  return {
    status: response.status,
    cacheControl: response.headers.get('Cache-Control'),
    html: await response.text(),
  };
}

const PAGES = [
  ['home', HomePage, '/'],
  ['/elections', ElectionsPage, '/elections'],
] as const;

describe.each(PAGES)(
  'the voting-is-open callout on %s',
  (_name, page, path) => {
    it('shows one open election with a link to its ballot', async () => {
      await seedOwner();
      await seedOpenElection();
      const { html } = await render(page, path, OWNER);
      expect(html).toContain('Voting is open: 2027 board election');
      expect(html).toMatch(
        /<a class="vote-callout"[^>]*href="\/vote#vote-election-e1"/,
      );
      expect(html).toContain('Go to your ballot');
    });

    it('counts an election and a motion, linking to every ballot', async () => {
      await seedOwner();
      await seedOpenElection();
      await seedOpenMotion();
      const { html } = await render(page, path, OWNER);
      expect(html).toContain('Voting is open: an election and a motion');
      expect(html).toMatch(/<a class="vote-callout"[^>]*href="\/vote"/);
      expect(html).toContain('Go to your ballots');
    });

    it('shows nothing once every ballot is cast', async () => {
      await seedOwner();
      await seedOpenElection();
      await castElectionBallot();
      const { html } = await render(page, path, OWNER);
      expect(html).not.toContain('vote-callout');
      expect(html).not.toContain('Voting is open');
    });

    it.each([
      ['official mode is off', { officialMode: false }],
      ['live voting is off', { liveVotingEnabled: false }],
    ])('shows nothing when %s', async (_label, flags) => {
      await seedOwner();
      await seedOpenElection();
      const { html } = await render(page, path, OWNER, flags);
      expect(html).not.toContain('vote-callout');
    });

    it('shows nothing to a visitor', async () => {
      await seedOwner();
      await seedOpenElection();
      const { html, cacheControl } = await render(page, path, null);
      expect(html).not.toContain('vote-callout');
      expect(cacheControl).toBeNull();
    });

    it('shows nothing to a signed-in account not yet verified', async () => {
      await seedOwner();
      await seedOpenElection();
      const { html, cacheControl } = await render(
        page,
        path,
        callerContext('u2', 'visitor', []),
      );
      expect(html).not.toContain('vote-callout');
      expect(cacheControl).toBeNull();
    });

    it('shows nothing to a board admin who holds no lot', async () => {
      await seedOwner();
      await seedOpenElection();
      const { html, cacheControl } = await render(
        page,
        path,
        callerContext('u3', 'board', []),
      );
      expect(html).not.toContain('vote-callout');
      expect(cacheControl).toBeNull();
    });

    it('marks the render private and uncacheable once the caller-specific read ran', async () => {
      await seedOwner();
      await seedOpenElection();
      expect((await render(page, path, OWNER)).cacheControl).toBe(
        'private, no-store',
      );
      // All cast: the read ran and found nothing to show, so the header stays.
      await castElectionBallot();
      expect((await render(page, path, OWNER)).cacheControl).toBe(
        'private, no-store',
      );
    });

    it('renders without the callout, and logs, when the read throws', async () => {
      await seedOwner();
      await seedOpenMotion();
      const log = vi.spyOn(console, 'error').mockImplementation(() => {});
      // Only the voting read touches member_votes on these pages, so moving it
      // aside fails that read and nothing else.
      await env.DATABASE.prepare(
        'ALTER TABLE member_votes RENAME TO member_votes_aside',
      ).run();
      try {
        const { status, html, cacheControl } = await render(page, path, OWNER);
        expect(status).toBe(200);
        expect(html).not.toContain('vote-callout');
        expect(cacheControl).toBe('private, no-store');
        expect(log).toHaveBeenCalledWith(
          '[voting] open-voting read failed:',
          expect.any(String),
        );
      } finally {
        await env.DATABASE.prepare(
          'ALTER TABLE member_votes_aside RENAME TO member_votes',
        ).run();
      }
    });
  },
);

// The gate asks for both halves of Lot authority. Real contexts carry
// `member` exactly when they carry a Lot, so each half is checked here with a
// context that has only the other. Home sets no header of its own, so the
// read not running shows as no Cache-Control at all.
describe('the callout needs member and a Lot, each on its own', () => {
  it.each([
    [
      'a Lot without the member capability',
      { ...callerContext('u4', 'visitor', []), lotIds: ['p1'] },
    ],
    [
      'the member capability without a Lot',
      callerContext('u5', 'homeowner', []),
    ],
  ])('shows nothing, and reads nothing, for %s', async (_label, ctx) => {
    await seedOwner();
    await seedOpenElection();
    const { html, cacheControl } = await render(HomePage, '/', ctx);
    expect(html).not.toContain('vote-callout');
    expect(cacheControl).toBeNull();
  });
});

describe('where the callout sits', () => {
  it('sits under the hero on home: above Next up on a phone, under the quick links wider', async () => {
    await seedOwner();
    await seedOpenElection();
    const { html } = await render(HomePage, '/', OWNER);
    const hero = html.indexOf('class="home-hero"');
    const phone = html.indexOf('vote-callout-band--phone');
    const actions = html.indexOf('class="home-actions"');
    const wide = html.indexOf('vote-callout-band--wide');
    const news = html.indexOf('class="home-news"');
    expect(hero).toBeGreaterThan(-1);
    expect(phone).toBeGreaterThan(hero);
    expect(actions).toBeGreaterThan(phone);
    expect(wide).toBeGreaterThan(actions);
    expect(news).toBeGreaterThan(wide);
  });

  it('puts the phone callout above the Next up card on home', async () => {
    await seedOwner();
    await seedOpenElection();
    await seedMeeting('m-next', {
      title: 'Annual meeting',
      date: associationDay(10),
      visibility: 'public',
    });
    const { html } = await render(HomePage, '/', OWNER);
    const phone = html.indexOf('vote-callout-band--phone');
    const nextUp = html.indexOf('class="home-next"');
    expect(phone).toBeGreaterThan(-1);
    expect(nextUp).toBeGreaterThan(phone);
  });

  it('sits under the lead on /elections, above the first election', async () => {
    await seedOwner();
    await seedOpenElection();
    const { html } = await render(ElectionsPage, '/elections', OWNER);
    const lead = html.indexOf('page-band__lead');
    const callout = html.indexOf('class="vote-callout"');
    const page = html.indexOf('class="elections-page"');
    expect(lead).toBeGreaterThan(-1);
    expect(page).toBeGreaterThan(lead);
    expect(callout).toBeGreaterThan(page);
  });
});
