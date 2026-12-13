// #744 (spec #715): the board's FAQ route. Add, edit, reorder and delete FAQ
// Entries, live on save. Every limit and link target is checked on the server,
// whatever the editor allowed.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';

vi.mock('../../src/server/authz/context', async (importActual) => ({
  ...(await importActual<typeof import('../../src/server/authz/context')>()),
  getAuthContext: async () => callerContext('b', 'board', []),
}));

import { DELETE, GET, PATCH, POST, PUT } from '../../src/pages/api/admin/faq';
import { callerContext } from './caller-context';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

beforeEach(async () => {
  await env.DATABASE.prepare('DELETE FROM faq_entries').run();
});

type Handler = (ctx: never) => Promise<Response>;

/** What the route says when migration 0054's CHECK, not its own check, refused. */
const CHECK_BACKSTOP = 'The FAQ entry breaks one of its limits';

function call(handler: Handler, method: string, body?: unknown) {
  return handler({
    request: new Request('http://localhost/api/admin/faq', {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  } as never);
}

interface Entry {
  id: string;
  question: string;
  answer: string;
  links: { label: string; target: string }[];
  shownWhen: string;
}

async function list(): Promise<Entry[]> {
  const res = await call(GET as Handler, 'GET');
  expect(res.status).toBe(200);
  return res.json();
}

const ENTRY = {
  question: 'Is there a pool?',
  answer: 'No, but the greenway is open dawn to dusk.',
  links: [] as { label: string; target: string }[],
  shownWhen: 'always',
};

async function create(fields: Partial<typeof ENTRY> = {}): Promise<string> {
  const res = await call(POST as Handler, 'POST', { ...ENTRY, ...fields });
  expect(res.status).toBe(201);
  return ((await res.json()) as { id: string }).id;
}

describe('adding an entry', () => {
  it('adds it at the end of the FAQ, live', async () => {
    await create({ question: 'First?' });
    await create({
      question: 'Second?',
      answer: 'One.\n\nTwo.',
      links: [
        { label: 'Forms', target: '/documents?category=Forms' },
        { label: 'City trash pickup', target: 'https://example.org/trash' },
      ],
      shownWhen: 'live_voting_on',
    });
    const entries = await list();
    expect(entries.map((e) => e.question)).toEqual(['First?', 'Second?']);
    expect(entries[1]).toMatchObject({
      answer: 'One.\n\nTwo.',
      links: [
        { label: 'Forms', target: '/documents?category=Forms' },
        { label: 'City trash pickup', target: 'https://example.org/trash' },
      ],
      shownWhen: 'live_voting_on',
    });
  });

  it('trims the fields and stores Windows line breaks as plain ones', async () => {
    await create({ question: '  Spaced?  ', answer: ' One.\r\n\r\nTwo. ' });
    const [entry] = await list();
    expect(entry.question).toBe('Spaced?');
    expect(entry.answer).toBe('One.\n\nTwo.');
  });

  it.each([
    'always',
    'resident_mode',
    'official_mode',
    'live_voting_off',
    'live_voting_on',
  ])('accepts the Shown-when condition %s', async (shownWhen) => {
    await create({ shownWhen });
    expect((await list())[0].shownWhen).toBe(shownWhen);
  });
});

describe('the server refuses what the limits forbid', () => {
  it.each<[string, Record<string, unknown>]>([
    ['a blank question', { question: '   ' }],
    ['a question over 160 characters', { question: 'q'.repeat(161) }],
    ['a blank answer', { answer: '' }],
    ['an answer over 1,500 characters', { answer: 'a'.repeat(1501) }],
    ['an unknown Shown-when condition', { shownWhen: 'tenants_on' }],
    ['a missing Shown-when condition', { shownWhen: undefined }],
    [
      'three links',
      {
        links: [
          { label: 'A', target: '/a' },
          { label: 'B', target: '/b' },
          { label: 'C', target: '/c' },
        ],
      },
    ],
    ['links that are not a list', { links: 'Forms' }],
    ['a link with no label', { links: [{ label: ' ', target: '/a' }] }],
    ['a link with no target', { links: [{ label: 'A', target: '' }] }],
    [
      'a label over 60 characters',
      { links: [{ label: 'l'.repeat(61), target: '/a' }] },
    ],
    [
      'a target over 500 characters',
      { links: [{ label: 'A', target: '/' + 'p'.repeat(500) }] },
    ],
    [
      'an http:// target',
      { links: [{ label: 'A', target: 'http://example.com' }] },
    ],
    [
      'a javascript: target',
      { links: [{ label: 'A', target: 'javascript:alert(1)' }] },
    ],
    [
      'a protocol-relative target',
      { links: [{ label: 'A', target: '//example.com' }] },
    ],
    [
      'a target with a backslash',
      { links: [{ label: 'A', target: '/\\example.com' }] },
    ],
    [
      'a target with a space',
      { links: [{ label: 'A', target: '/documents?q=a b' }] },
    ],
    ['a relative target', { links: [{ label: 'A', target: 'documents' }] }],
  ])('refuses %s with 400', async (_name, fields) => {
    const res = await call(POST as Handler, 'POST', { ...ENTRY, ...fields });
    expect(res.status).toBe(400);
    // The route's own reason, not the database CHECK's backstop message,
    // which would also answer 400 if the route's check were missing.
    const reason = await res.text();
    expect(reason).not.toBe('');
    expect(reason).not.toBe(CHECK_BACKSTOP);
    expect(await list()).toEqual([]);
  });

  it('accepts an entry at every limit', async () => {
    const res = await call(POST as Handler, 'POST', {
      question: 'q'.repeat(160),
      answer: 'a'.repeat(1500),
      links: [
        { label: 'l'.repeat(60), target: '/' + 'p'.repeat(499) },
        { label: 'Second', target: 'https://example.org/trash' },
      ],
      shownWhen: 'always',
    });
    expect(res.status).toBe(201);
    const [entry] = await list();
    expect(entry.question).toHaveLength(160);
    expect(entry.answer).toHaveLength(1500);
    expect(entry.links.map((l) => [l.label.length, l.target.length])).toEqual([
      [60, 500],
      [6, 25],
    ]);
  });

  it('refuses the same on an edit, leaving the entry as it was', async () => {
    const id = await create();
    const res = await call(PATCH as Handler, 'PATCH', {
      id,
      ...ENTRY,
      links: [{ label: 'A', target: 'javascript:alert(1)' }],
    });
    expect(res.status).toBe(400);
    expect((await list())[0].links).toEqual([]);
  });

  it('refuses a body that is not JSON', async () => {
    const res = await POST({
      request: new Request('http://localhost/api/admin/faq', {
        method: 'POST',
        body: '{',
      }),
    } as never);
    expect(res.status).toBe(400);
  });
});

describe('editing an entry', () => {
  it('replaces its fields, keeping its place', async () => {
    await create({ question: 'First?' });
    const id = await create({ question: 'Second?' });
    const res = await call(PATCH as Handler, 'PATCH', {
      id,
      question: 'Second, edited?',
      answer: 'Edited.',
      links: [{ label: 'Policies', target: '/documents?category=Policies' }],
      shownWhen: 'official_mode',
    });
    expect(res.status).toBe(204);
    const entries = await list();
    expect(entries.map((e) => e.question)).toEqual([
      'First?',
      'Second, edited?',
    ]);
    expect(entries[1]).toMatchObject({
      answer: 'Edited.',
      links: [{ label: 'Policies', target: '/documents?category=Policies' }],
      shownWhen: 'official_mode',
    });
  });

  it('answers 404 for an entry that is gone', async () => {
    const res = await call(PATCH as Handler, 'PATCH', {
      id: 'missing',
      ...ENTRY,
    });
    expect(res.status).toBe(404);
  });
});

describe('reordering', () => {
  it('puts the entries in the order sent', async () => {
    const a = await create({ question: 'A?' });
    const b = await create({ question: 'B?' });
    const c = await create({ question: 'C?' });
    const res = await call(PUT as Handler, 'PUT', { order: [c, a, b] });
    expect(res.status).toBe(204);
    expect((await list()).map((e) => e.question)).toEqual(['C?', 'A?', 'B?']);
    // A new entry still goes after every other.
    await create({ question: 'D?' });
    expect((await list()).map((e) => e.question)).toEqual([
      'C?',
      'A?',
      'B?',
      'D?',
    ]);
  });

  it('answers 409 and changes nothing when the list sent is out of date', async () => {
    const a = await create({ question: 'A?' });
    const b = await create({ question: 'B?' });
    await create({ question: 'Added meanwhile?' });
    const res = await call(PUT as Handler, 'PUT', { order: [b, a] });
    expect(res.status).toBe(409);
    expect((await list()).map((e) => e.question)).toEqual([
      'A?',
      'B?',
      'Added meanwhile?',
    ]);
  });

  it('answers 409 when the list names an entry that is gone', async () => {
    const a = await create({ question: 'A?' });
    const res = await call(PUT as Handler, 'PUT', { order: ['gone', a] });
    expect(res.status).toBe(409);
  });

  it('changes nothing when the list has the right length but one id is gone', async () => {
    // One entry was deleted and another added since the list was read: the
    // count still matches, so only the check that every id exists stops it.
    const a = await create({ question: 'A?' });
    const b = await create({ question: 'B?' });
    const c = await create({ question: 'C?' });
    const res = await call(PUT as Handler, 'PUT', { order: [c, b, 'gone'] });
    expect(res.status).toBe(409);
    expect((await list()).map((e) => e.id)).toEqual([a, b, c]);
  });

  it.each<[string, unknown]>([
    ['no order', {}],
    ['an order that is not a list', { order: 'a,b' }],
    ['an empty order', { order: [] }],
    ['an entry named twice', { order: ['x', 'x'] }],
    ['an id that is not text', { order: [1] }],
  ])('refuses %s with 400', async (_name, body) => {
    const res = await call(PUT as Handler, 'PUT', body);
    expect(res.status).toBe(400);
  });
});

describe('deleting', () => {
  it('removes the entry', async () => {
    const a = await create({ question: 'A?' });
    await create({ question: 'B?' });
    const res = await call(DELETE as Handler, 'DELETE', { id: a });
    expect(res.status).toBe(204);
    expect((await list()).map((e) => e.question)).toEqual(['B?']);
  });

  it('answers 404 for an entry that is gone', async () => {
    const res = await call(DELETE as Handler, 'DELETE', { id: 'missing' });
    expect(res.status).toBe(404);
  });
});
