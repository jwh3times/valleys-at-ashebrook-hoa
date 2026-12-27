// #804: migration 0055 drops `meetings.document_id`, which Meeting Attachments
// (0051, #731) replaced. A foreign key names the column, so the table has to be
// rebuilt, and dropping a table fires its children's ON DELETE actions even
// with foreign keys deferred. That loses motions, votes, attendance, proxies
// and attachments while `PRAGMA foreign_key_check` stays clean, so this
// compares the contents of every table, not only counts or that check.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll } from 'vitest';

// Names carry their .sql extension, so compare by prefix. The test stops at
// 0055 as shipped.
const MIGRATION = '0055_';
const NEXT = '0056_';

const NOW = 1_790_000_000;

type Row = Record<string, string | number | null>;

function insert(table: string, row: Row) {
  const names = Object.keys(row);
  return env.DATABASE.prepare(
    `INSERT INTO ${table} (${names.join(', ')})
     VALUES (${names.map(() => '?').join(', ')})`,
  )
    .bind(...Object.values(row))
    .run();
}

async function all<T = Row>(sql: string): Promise<T[]> {
  return (await env.DATABASE.prepare(sql).all<T>()).results;
}

async function tableNames(): Promise<string[]> {
  const rows = await all<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
  );
  return rows
    .map((row) => row.name)
    .filter((name) => !/^(sqlite_|_cf_|d1_migrations$)/.test(name));
}

/** Every row of every table, without the one column 0055 drops. */
async function contents(): Promise<Record<string, Row[]>> {
  const out: Record<string, Row[]> = {};
  for (const table of await tableNames()) {
    const rows = await all(`SELECT * FROM "${table}"`);
    if (table === 'meetings') for (const row of rows) delete row.document_id;
    out[table] = rows.sort((a, b) =>
      JSON.stringify(a) < JSON.stringify(b) ? -1 : 1,
    );
  }
  return out;
}

/** Every foreign key in the database, apart from the dropped column's own. */
async function foreignKeys(): Promise<string[]> {
  const out: string[] = [];
  for (const table of await tableNames()) {
    const keys = await all(
      `SELECT "from", "table", "to", on_update, on_delete
       FROM pragma_foreign_key_list('${table}')`,
    );
    for (const key of keys) {
      if (table === 'meetings' && key.from === 'document_id') continue;
      out.push(
        `${table}.${key.from} -> ${key.table}.${key.to} ` +
          `ON UPDATE ${key.on_update} ON DELETE ${key.on_delete}`,
      );
    }
  }
  return out.sort();
}

function meetingColumns() {
  return all(
    `SELECT name, type, "notnull", dflt_value, pk
     FROM pragma_table_info('meetings') ORDER BY cid`,
  );
}

function meetingIndexes() {
  return all(
    `SELECT name, sql FROM sqlite_master
     WHERE type = 'index' AND tbl_name = 'meetings' ORDER BY name`,
  );
}

async function seed() {
  await insert('documents', {
    id: 'minutes-doc',
    title: 'May minutes',
    category: 'Minutes',
    visibility: 'public',
    r2_key: 'documents/minutes-doc/file.pdf',
    filename: 'file.pdf',
    size_bytes: 10,
    content_type: 'application/pdf',
    uploaded_at: NOW,
    updated_at: NOW,
  });
  for (const id of ['mover', 'second', 'grantor', 'holder']) {
    await insert('parties', {
      id,
      kind: 'person',
      created_at: NOW,
      updated_at: NOW,
    });
    await insert('people', {
      party_id: id,
      full_name: `Person ${id}`,
      name_normalized: `person ${id}`,
      updated_at: NOW,
    });
  }
  await insert('lots', {
    id: 'lot',
    address: '1 Example Way',
    address_normalized: '1 example way',
    created_at: NOW,
    updated_at: NOW,
  });

  // Every column holds its own value, so a copy that shifts one shows.
  await insert('meetings', {
    id: 'may',
    body: 'board',
    kind: 'regular',
    date: '2026-05-12',
    start_time: '19:00',
    location: 'Clubhouse',
    title: 'May board meeting',
    summary_md: 'What was decided',
    document_id: 'minutes-doc',
    quorum_required: 3,
    status: 'approved',
    visibility: 'public',
    approved_at: NOW + 1,
    approved_by: 'approver',
    created_by: 'creator',
    created_at: NOW + 2,
    updated_at: NOW + 3,
    agenda: 'Call to order\nBudget',
    calendar_entry_id: 'entry-may',
  });
  // Only the required columns, so the rest hold their defaults or NULL.
  await insert('meetings', {
    id: 'june',
    body: 'member',
    kind: 'annual',
    date: '2026-06-09',
    title: 'Annual meeting',
    created_by: 'creator',
    created_at: NOW,
    updated_at: NOW,
  });
  for (const [id, meetingId] of [
    ['may-motion', 'may'],
    ['june-motion', 'june'],
  ])
    await insert('motions', {
      id,
      meeting_id: meetingId,
      sequence: 1,
      text: `Text of ${id}`,
      mover_person_id: 'mover',
      second_person_id: 'second',
      outcome: 'passed',
      created_by: 'creator',
      created_at: NOW,
      updated_at: NOW,
    });
  // May's minutes were approved by a motion at the June meeting.
  await env.DATABASE.prepare(
    "UPDATE meetings SET approved_by_motion_id = 'june-motion' WHERE id = 'may'",
  ).run();

  await insert('meeting_documents', {
    meeting_id: 'may',
    document_id: 'minutes-doc',
    role: 'minutes',
    position: 0,
  });
  await insert('board_attendance', {
    id: 'board-attendance',
    meeting_id: 'may',
    person_id: 'mover',
    present: 1,
  });
  await insert('board_votes', {
    id: 'board-vote',
    motion_id: 'may-motion',
    person_id: 'mover',
    choice: 'yes',
  });
  await insert('proxies', {
    id: 'proxy',
    property_id: 'lot',
    grantor_person_id: 'grantor',
    holder_name: 'Person holder',
    holder_person_id: 'holder',
    meeting_id: 'june',
    created_by: 'creator',
    created_at: NOW,
    updated_at: NOW,
  });
  await insert('member_attendance', {
    id: 'member-attendance',
    meeting_id: 'june',
    property_id: 'lot',
    present: 1,
    represented_by_person_id: 'holder',
    proxy_id: 'proxy',
  });
  await insert('member_votes', {
    id: 'member-vote',
    motion_id: 'june-motion',
    property_id: 'lot',
    cast_by_person_id: 'holder',
    weight: 1,
    choice: 'yes',
    proxy_id: 'proxy',
  });
  await insert('motion_eligibility', {
    motion_id: 'june-motion',
    property_id: 'lot',
    weight: 1,
  });
  await insert('resolutions', {
    id: 'resolution',
    number: '2026-01',
    title: 'Pool hours',
    body_md: 'Resolved.',
    adopted_by_motion_id: 'may-motion',
    created_by: 'creator',
    created_at: NOW,
    updated_at: NOW,
  });
  await insert('elections', {
    id: 'election',
    meeting_id: 'june',
    title: 'Board election',
    seats: 2,
    election_date: '2026-06-09',
    created_by: 'creator',
    created_at: NOW,
    updated_at: NOW,
  });

  // The audit families that cite a meeting as evidence.
  for (const [table, family, detail] of [
    [
      'roster_changes',
      'roster_change',
      { effective_day_basis: 'unknown', reason_code: 'recorded' },
    ],
    [
      'board_service_changes',
      'board_service_change',
      { effective_day_basis: 'unknown', reason_code: 'elected' },
    ],
    ['identity_events', 'identity', { reason_code: 'recorded' }],
  ] as const) {
    await insert('audit_events', {
      id: `${table}-event`,
      family,
      event_kind: 'recorded',
      correlation_id: `${table}-correlation`,
      correlation_sequence: 0,
      actor_kind: 'bootstrap',
      operation_key: `${table}-operation`,
      recorded_at: NOW,
    });
    await insert(table, {
      event_id: `${table}-event`,
      ...detail,
      evidence_kind: 'meeting',
      evidence_meeting_id: 'june',
    });
  }
}

let before: {
  contents: Record<string, Row[]>;
  foreignKeys: string[];
  columns: Row[];
  indexes: Row[];
};

beforeAll(async () => {
  const migrations = env.MIGRATIONS!;
  await applyD1Migrations(
    env.DATABASE,
    migrations.filter((m) => m.name < MIGRATION),
  );
  await seed();
  before = {
    contents: await contents(),
    foreignKeys: await foreignKeys(),
    columns: await meetingColumns(),
    indexes: await meetingIndexes(),
  };
  await applyD1Migrations(
    env.DATABASE,
    migrations.filter((m) => m.name < NEXT),
  );
});

describe('migration 0055', () => {
  it('drops document_id and leaves every other meetings column and index as it was', async () => {
    const names = (await meetingColumns()).map((column) => column.name);
    expect(names).not.toContain('document_id');
    expect(before.columns.map((column) => column.name)).toContain(
      'document_id',
    );
    expect(await meetingColumns()).toEqual(
      before.columns.filter((column) => column.name !== 'document_id'),
    );
    expect(await meetingIndexes()).toEqual(before.indexes);
  });

  it('keeps every row of every table, whatever references a meeting', async () => {
    // The comparison proves nothing about a table that was empty.
    const referencing = before.foreignKeys
      .filter((key) => key.includes(' -> meetings.'))
      .map((key) => key.slice(0, key.indexOf('.')));
    expect(referencing).toHaveLength(9);
    const unseeded = [
      ...referencing,
      'meetings',
      'board_votes',
      'member_votes',
      'motion_eligibility',
      'resolutions',
    ].filter((table) => before.contents[table].length === 0);
    expect(unseeded).toEqual([]);

    expect(await contents()).toEqual(before.contents);
  });

  it('keeps every foreign key, with its delete action, and breaks none', async () => {
    expect(await foreignKeys()).toEqual(before.foreignKeys);
    expect(await all('PRAGMA foreign_key_check')).toEqual([]);
  });

  it('still limits a calendar entry id to between 1 and 1,024 characters', async () => {
    const link = (value: string) =>
      env.DATABASE.prepare(
        "UPDATE meetings SET calendar_entry_id = ? WHERE id = 'june'",
      )
        .bind(value)
        .run();
    await expect(link('')).rejects.toThrow(/CHECK constraint failed/);
    await expect(link('x'.repeat(1025))).rejects.toThrow(
      /CHECK constraint failed/,
    );
    await link('x'.repeat(1024));
  });
});
