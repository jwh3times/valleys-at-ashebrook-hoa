// #744 (spec #715): the FAQ on the home page. Every entry whose Shown-when
// condition the site's switches make true, in the board's order, as native
// <details name="faq"> with the first open, so it works without JavaScript.
import { env, applyD1Migrations } from 'cloudflare:test';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import HomePage from '../../src/pages/index.astro';
import { DEFAULT_SITE_SETTINGS, type SiteSettings } from '../../src/lib/types';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

async function renderHome(site: Partial<SiteSettings> = {}) {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  return container.renderToString(HomePage, {
    locals: {
      site: { ...DEFAULT_SITE_SETTINGS, ...site },
      authContext: null,
    } as unknown as App.Locals,
    request: new Request('http://localhost/'),
  });
}

/** The FAQ section's markup, or null when the page leaves it out. */
function faqSection(html: string): string | null {
  return (
    html.match(
      /<section[^>]*aria-labelledby="home-faq"[\s\S]*?<\/section>/,
    )?.[0] ?? null
  );
}

function items(html: string): string[] {
  return [
    ...(faqSection(html) ?? '').matchAll(/<details\b[\s\S]*?<\/details>/g),
  ].map((m) => m[0]);
}

/** Each item's question: the text of the one span its summary carries. */
function questions(html: string): string[] {
  return items(html).map((item) =>
    item
      .match(/<summary\b[^>]*>[\s\S]*?<\/summary>/)![0]
      .match(/<span class="home-faq__text">([^<]*)<\/span>/)![1]
      .trim(),
  );
}

let sequence = 0;
async function addEntry(
  question: string,
  shownWhen: string,
  fields: { answer?: string; links?: [string, string][] } = {},
) {
  const links = fields.links ?? [];
  await env.DATABASE.prepare(
    `INSERT INTO faq_entries (id, question, answer, link1_label, link1_target,
       link2_label, link2_target, shown_when, position, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`,
  )
    .bind(
      `e${sequence}`,
      question,
      fields.answer ?? `The answer to ${question}`,
      links[0]?.[0] ?? null,
      links[0]?.[1] ?? null,
      links[1]?.[0] ?? null,
      links[1]?.[1] ?? null,
      shownWhen,
      sequence++,
    )
    .run();
}

describe('which entries show', () => {
  beforeEach(async () => {
    await env.DATABASE.prepare('DELETE FROM faq_entries').run();
    sequence = 0;
    await addEntry('Always?', 'always');
    await addEntry('Resident?', 'resident_mode');
    await addEntry('Official?', 'official_mode');
    await addEntry('Voting off?', 'live_voting_off');
    await addEntry('Voting on?', 'live_voting_on');
  });

  it.each<[string, Partial<SiteSettings>, string[]]>([
    [
      'resident mode, live voting off',
      { officialMode: false, liveVotingEnabled: false },
      ['Always?', 'Resident?', 'Voting off?'],
    ],
    [
      // Live voting needs official mode, so the switch alone turns nothing on.
      'resident mode, live voting switched on',
      { officialMode: false, liveVotingEnabled: true },
      ['Always?', 'Resident?', 'Voting off?'],
    ],
    [
      'official mode, live voting off',
      { officialMode: true, liveVotingEnabled: false },
      ['Always?', 'Official?', 'Voting off?'],
    ],
    [
      'official mode, live voting on',
      { officialMode: true, liveVotingEnabled: true },
      ['Always?', 'Official?', 'Voting on?'],
    ],
  ])('under %s', async (_name, site, expected) => {
    expect(questions(await renderHome(site))).toEqual(expected);
  });

  it('treats a flag that is not literally true as off', async () => {
    const html = await renderHome({
      officialMode: 'true' as unknown as boolean,
      liveVotingEnabled: 1 as unknown as boolean,
    });
    expect(questions(html)).toEqual(['Always?', 'Resident?', 'Voting off?']);
  });

  it('keeps live voting off in official mode unless its switch is literally true', async () => {
    const html = await renderHome({
      officialMode: true,
      liveVotingEnabled: 1 as unknown as boolean,
    });
    expect(questions(html)).toEqual(['Always?', 'Official?', 'Voting off?']);
  });

  it('follows the board’s order', async () => {
    await env.DATABASE.prepare(
      'UPDATE faq_entries SET position = 10 - position',
    ).run();
    expect(questions(await renderHome())).toEqual([
      'Voting off?',
      'Resident?',
      'Always?',
    ]);
  });
});

describe('the section', () => {
  beforeEach(async () => {
    await env.DATABASE.prepare('DELETE FROM faq_entries').run();
    sequence = 0;
  });

  it('is left out when no entry matches', async () => {
    await addEntry('Official?', 'official_mode');
    const html = await renderHome({ officialMode: false });
    expect(faqSection(html)).toBeNull();
    expect(html).not.toContain('Common questions');
  });

  it('opens the first entry only, each a <details name="faq">', async () => {
    await addEntry('First?', 'always');
    await addEntry('Second?', 'always');
    await addEntry('Third?', 'always');
    const [first, ...rest] = items(await renderHome());
    expect(first).toMatch(/^<details\b[^>]*\bname="faq"[^>]*\bopen\b/);
    expect(rest).toHaveLength(2);
    for (const item of rest) {
      expect(item).toMatch(/^<details\b[^>]*\bname="faq"/);
      expect(item.match(/^<details\b[^>]*>/)![0]).not.toMatch(/\bopen\b/);
    }
  });

  it('carries the approved copy and its two links', async () => {
    await addEntry('First?', 'always');
    const section = faqSection(await renderHome())!;
    expect(section).toContain('Common questions');
    expect(section).toContain('New here, or looking for something?');
    expect(section).toContain('Quick answers to what neighbors ask most.');
    expect(section).toMatch(
      /<a\b[^>]*href="\/contact"[^>]*>\s*Send a question\s*<\/a>/,
    );
    expect(section).toMatch(
      /<a\b[^>]*href="\/documents\?category=FAQs\+%26\+How-To"[^>]*>\s*More how-to guides in the library\s*<\/a>/,
    );
  });

  it('shows an answer as plain-text paragraphs, split on blank lines', async () => {
    await addEntry('Markup?', 'always', {
      answer: 'One <b>bold</b> line.\nStill one.\n\n  Two.  ',
    });
    const [item] = items(await renderHome());
    const paragraphs = [...item.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map(
      (m) => m[1],
    );
    expect(paragraphs).toEqual([
      'One &lt;b&gt;bold&lt;/b&gt; line.\nStill one.',
      'Two.',
    ]);
    expect(item).not.toContain('<b>');
  });

  it('shows the entry’s links with their labels', async () => {
    await addEntry('Links?', 'always', {
      links: [
        ['Forms', '/documents?category=Forms'],
        ['City trash pickup', 'https://example.org/trash'],
      ],
    });
    const [item] = items(await renderHome());
    expect(item).toMatch(
      /<a\b[^>]*href="\/documents\?category=Forms"[^>]*>\s*Forms\s*<\/a>/,
    );
    expect(item).toMatch(
      /<a\b[^>]*href="https:\/\/example\.org\/trash"[^>]*>\s*City trash pickup\s*<\/a>/,
    );
  });
});

describe('the seeded entries', () => {
  it('show the live-voting-off answer on a resident site', async () => {
    // The suites above cleared the table, so put back the migration's own
    // seed statement rather than a copy of its wording.
    await env.DATABASE.prepare('DELETE FROM faq_entries').run();
    await applySeeds();
    const html = await renderHome({ officialMode: false });
    expect(questions(html)).toEqual([
      'How do I get a homeowner account?',
      'Where are the covenants and neighborhood rules?',
      'I want to build a fence or paint my house. What do I do?',
      'How can I attend a board meeting?',
      'Can I vote online?',
    ]);
    expect(faqSection(html)).toContain('Not on this site yet.');
    expect(faqSection(html)).not.toContain('Yes. When the board opens');
  });
});

/** The seed statement from migration 0054, run again on the cleared table. */
async function applySeeds() {
  const migration = env.MIGRATIONS!.find((m) => m.name.startsWith('0054_'));
  const insert = migration!.queries.find((q) =>
    q.replace(/^(--[^\n]*\n|\s)*/, '').startsWith('INSERT INTO faq_entries'),
  );
  await env.DATABASE.prepare(insert!).run();
}
