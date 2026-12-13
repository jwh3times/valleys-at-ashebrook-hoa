// #744 (spec #715): FAQ Entries. A board-managed question and plain-text
// answer with up to two links and one Shown-when condition, all public. The
// migration seeds the six approved entries (#676 §11), and CHECKs hold every
// limit, so a write that skips the route still cannot store a bad entry.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

interface Row {
  question: string;
  answer: string;
  link1_label: string | null;
  link1_target: string | null;
  link2_label: string | null;
  link2_target: string | null;
  shown_when: string;
}

async function entries() {
  const { results } = await env.DATABASE.prepare(
    `SELECT question, answer, link1_label, link1_target, link2_label,
            link2_target, shown_when
       FROM faq_entries ORDER BY position`,
  ).all<Row>();
  return results;
}

describe('the seeded FAQ Entries', () => {
  it('are the six approved entries, in order, with their conditions', async () => {
    const rows = await entries();
    expect(rows.map((r) => [r.question, r.shown_when])).toEqual([
      ['How do I get a homeowner account?', 'always'],
      ['Where are the covenants and neighborhood rules?', 'always'],
      ['I want to build a fence or paint my house. What do I do?', 'always'],
      ['How can I attend a board meeting?', 'always'],
      ['Can I vote online?', 'live_voting_off'],
      ['Can I vote online?', 'live_voting_on'],
    ]);
  });

  it('carry the approved answers', async () => {
    const answers = (await entries()).map((r) => r.answer);
    expect(answers).toEqual([
      'Choose Create account and sign up with your email. Then verify your property: enter its address and your name as it appears on the deed, and we send a one-time code to a phone or email the association already has on file. Only an owner on record can verify.',
      'In the document library. The declaration, bylaws and amendments are under Governing Documents, and the architectural guidelines and other rules are under Policies.',
      'Get architectural approval before any exterior change. The request form is under Forms, and the architectural guidelines under Policies say what needs approval.',
      'Upcoming meetings are on the calendar and the Meetings page. A meeting’s page has its agenda and, for an online meeting, its Google Meet link. Subscribe to the calendar to get them in your own.',
      'Not on this site yet. The board runs elections and member votes, and their results are recorded on the Elections page.',
      'Yes. When the board opens an election or a motion for online voting, verified owners get a ballot for each of their lots on the Vote page. The Elections page links to it while voting is open.',
    ]);
  });

  it('link the library categories their answers name, never one document', async () => {
    const links = (await entries()).map((r) => [
      r.link1_label,
      r.link1_target,
      r.link2_label,
      r.link2_target,
    ]);
    expect(links).toEqual([
      [null, null, null, null],
      [
        'Governing Documents',
        '/documents?category=Governing+Documents',
        'Policies',
        '/documents?category=Policies',
      ],
      [
        'Forms',
        '/documents?category=Forms',
        'Policies',
        '/documents?category=Policies',
      ],
      [null, null, null, null],
      [null, null, null, null],
      [null, null, null, null],
    ]);
  });
});

describe('faq_entries CHECKs', () => {
  beforeEach(async () => {
    await env.DATABASE.prepare('DELETE FROM faq_entries').run();
  });

  type Entry = Partial<Row> & { position?: unknown };

  function insert(entry: Entry) {
    const row = {
      question: 'Is there a pool?',
      answer: 'No.',
      link1_label: null,
      link1_target: null,
      link2_label: null,
      link2_target: null,
      shown_when: 'always',
      position: 0,
      ...entry,
    };
    return env.DATABASE.prepare(
      `INSERT INTO faq_entries (id, question, answer, link1_label, link1_target,
         link2_label, link2_target, shown_when, position, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`,
    )
      .bind(
        crypto.randomUUID(),
        row.question,
        row.answer,
        row.link1_label,
        row.link1_target,
        row.link2_label,
        row.link2_target,
        row.shown_when,
        row.position,
      )
      .run();
  }

  it('accepts an entry at every limit', async () => {
    await expect(
      insert({
        question: 'q'.repeat(160),
        answer: 'a'.repeat(1500),
        link1_label: 'l'.repeat(60),
        link1_target: '/' + 'p'.repeat(499),
        link2_label: 'Raleigh',
        link2_target: 'https://example.org/trash',
      }),
    ).resolves.toBeDefined();
  });

  it.each<[string, Entry]>([
    ['a blank question', { question: '' }],
    ['a question over 160 characters', { question: 'q'.repeat(161) }],
    ['a blank answer', { answer: '   ' }],
    ['an answer over 1,500 characters', { answer: 'a'.repeat(1501) }],
    [
      'a label over 60 characters',
      { link1_label: 'l'.repeat(61), link1_target: '/documents' },
    ],
    [
      'a target over 500 characters',
      { link1_label: 'Docs', link1_target: '/' + 'p'.repeat(500) },
    ],
    ['a label with no target', { link1_label: 'Docs' }],
    ['a target with no label', { link2_target: '/documents' }],
    [
      'an http:// target',
      { link1_label: 'Docs', link1_target: 'http://example.com' },
    ],
    [
      'a javascript: target',
      { link1_label: 'Docs', link1_target: 'javascript:alert(1)' },
    ],
    [
      'a protocol-relative target',
      { link1_label: 'Docs', link1_target: '//example.com' },
    ],
    [
      'a target with a backslash',
      { link1_label: 'Docs', link1_target: '/\\example.com' },
    ],
    [
      'a relative path without a leading slash',
      { link1_label: 'Docs', link1_target: 'documents' },
    ],
    ['an unknown condition', { shown_when: 'tenant_access_on' }],
    ['a negative position', { position: -1 }],
    ['a fractional position', { position: 1.5 }],
  ])('refuses %s', async (_name, entry) => {
    await expect(insert(entry)).rejects.toThrow(/CHECK constraint failed/);
  });

  it.each([
    'resident_mode',
    'official_mode',
    'live_voting_off',
    'live_voting_on',
  ])('accepts the condition %s', async (shownWhen) => {
    await expect(insert({ shown_when: shownWhen })).resolves.toBeDefined();
  });
});
