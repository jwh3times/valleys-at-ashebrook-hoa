import { seedRosterOwner } from './roster-fixtures';
import { seedAccountLink } from './roster-fixtures';
import { env, applyD1Migrations } from 'cloudflare:test';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import VotePage from '../../src/pages/vote.astro';
import NotFoundPage from '../../src/pages/404.astro';
import { DEFAULT_SITE_SETTINGS } from '../../src/lib/types';
import { getDb } from '../../src/server/db/client';
import {
  candidates,
  electionEligibility,
  elections,
  memberVotes,
  motionEligibility,
  motions,
  meetings,
  lots,
  settings,
} from '../../src/server/db/schema';
import { parties, people, ownerships } from '../../src/server/db/roster-schema';
import { users } from '../../src/server/db/auth-schema';
import { callerContext } from './caller-context';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

const now = new Date('2026-08-07T12:00:00Z');

beforeEach(async () => {
  const db = getDb(env);
  await db.delete(memberVotes);
  await db.delete(electionEligibility);
  await db.delete(candidates);
  await db.delete(elections);
  await db.delete(motionEligibility);
  await db.delete(motions);
  await db.delete(meetings);
  // #248 part 2: ownerships reference both parties and lots with
  // RESTRICT, so the roster goes before the lots it points at.
  await env.DATABASE.prepare('DELETE FROM person_links').run();
  await env.DATABASE.prepare('DELETE FROM person_verifications').run();
  await db.delete(ownerships);
  await db.delete(people);
  await db.delete(parties);
  await db.delete(lots);
  await db.delete(users);
  await db.delete(settings);
});

async function makeContainer() {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  container.insertPageRoute('/404', NotFoundPage);
  return container;
}

function localsWith(
  officialMode: boolean,
  liveVotingEnabled: boolean,
  authContext: unknown,
) {
  return {
    site: { ...DEFAULT_SITE_SETTINGS, officialMode, liveVotingEnabled },
    authContext,
  } as unknown as App.Locals;
}

describe('/vote', () => {
  it('renders the generic 404 when official mode is off', async () => {
    const container = await makeContainer();
    const response = await container.renderToResponse(VotePage, {
      request: new Request('http://localhost/vote'),
      locals: localsWith(false, true, null),
    });
    expect(await response.text()).toContain('Page not found');
  });

  it('renders the generic 404 when live voting is disabled', async () => {
    const container = await makeContainer();
    const response = await container.renderToResponse(VotePage, {
      request: new Request('http://localhost/vote'),
      locals: localsWith(true, false, null),
    });
    expect(await response.text()).toContain('Page not found');
  });

  it('prompts an anonymous visitor to sign in when both flags are on', async () => {
    const container = await makeContainer();
    const html = await container.renderToString(VotePage, {
      request: new Request('http://localhost/vote'),
      locals: localsWith(true, true, null),
    });
    expect(html).toContain('Sign in');
  });

  it('renders an eligible open voting item for a verified homeowner', async () => {
    await insertOpenElection();
    const container = await makeContainer();
    const html = await container.renderToString(VotePage, {
      request: new Request('http://localhost/vote'),
      locals: localsWith(true, true, {
        ...callerContext('u1', 'homeowner', ['p1']),
        personId: 'person-u1',
      }),
    });
    expect(html).toContain('Board election');
    expect(html).toContain('Candidate One');
    expect(html).toContain('101 Example Street');
  });

  it('renders an empty state for a verified homeowner without open items', async () => {
    const container = await makeContainer();
    const html = await container.renderToString(VotePage, {
      request: new Request('http://localhost/vote'),
      locals: localsWith(true, true, {
        ...callerContext('u1', 'homeowner', ['p1']),
        personId: 'person-u1',
      }),
    });
    expect(html).toContain('There are no open ballots for your lots.');
    expect(html).toMatch(
      /<a href="\/elections" class="btn">See elections<\/a>/,
    );
  });
});

/** #726: the page as the Vote artboard draws it. */
describe('/vote redesign', () => {
  function render(authContext: unknown) {
    return makeContainer().then((container) =>
      container.renderToString(VotePage, {
        request: new Request('http://localhost/vote'),
        locals: localsWith(true, true, authContext),
      }),
    );
  }

  it('opens with the Open ballots band', async () => {
    const html = await render(null);
    expect(html).toContain('<p class="page-band__eyebrow">Member voting</p>');
    expect(html).toContain('<h1 class="page-band__title">Open ballots</h1>');
    // The eyebrow stands where the breadcrumb would; /elections has one.
    expect(html).not.toContain('aria-label="Breadcrumb"');
    expect(html).toContain(
      'Each lot you can vote for gets its own ballot. Every ballot is final once cast.',
    );
  });

  it('asks a signed-out visitor to sign in, with one button', async () => {
    const html = await render(null);
    expect(html).toContain('Sign in to see the ballots for your lots.');
    expect(html).toMatch(/<a href="\/login" class="btn">Sign in<\/a>/);
  });

  it('asks an account with no verified lot to verify one', async () => {
    const html = await render(callerContext('u1', 'visitor', []));
    expect(html).toContain('Verify your property before you can vote.');
    expect(html).toMatch(
      /<a href="\/verify-property" class="btn">Verify your property<\/a>/,
    );
    expect(html).not.toContain('Sign in to see the ballots');
  });

  it('heads each ballot with the lot number and address', async () => {
    await insertOpenElection();
    await getDb(env).update(lots).set({ platLotNumber: '12' });
    const html = await render({
      ...callerContext('u1', 'homeowner', ['p1']),
      personId: 'person-u1',
    });
    expect(html).toContain('Lot 12 · 101 Example Street');
  });
});

async function insertOpenElection() {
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
  // The page's read model resolves the caller's lots from user_property_links
  // rather than from AuthContext.lotIds, so the link has to be real.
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
  await db.insert(elections).values({
    id: 'e1',
    title: 'Board election',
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
    id: 'c1',
    electionId: 'e1',
    fullName: 'Candidate One',
    sequence: 1,
    votes: null,
    won: false,
    withdrawn: false,
    createdAt: now,
  });
  await db
    .insert(electionEligibility)
    .values({ electionId: 'e1', propertyId: 'p1', weight: 1 });
}
