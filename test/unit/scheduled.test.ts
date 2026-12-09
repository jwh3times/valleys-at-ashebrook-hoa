import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const cleanupVerificationState = vi.hoisted(() => vi.fn());
const cleanupSavedReportContent = vi.hoisted(() => vi.fn());
const runInvariants = vi.hoisted(() => vi.fn());
const driveKeepalive = vi.hoisted(() => vi.fn());
const sweepR2Orphans = vi.hoisted(() => vi.fn());
const reconcilePayments = vi.hoisted(() => vi.fn());

vi.mock('../../src/server/cleanup/verification', () => ({
  cleanupVerificationState,
}));

vi.mock('../../src/server/cleanup/reports', () => ({
  cleanupSavedReportContent,
}));

vi.mock('../../src/server/drive/keepalive', () => ({ driveKeepalive }));

vi.mock('../../src/server/documents/sweep', () => ({ sweepR2Orphans }));

vi.mock('../../src/server/payments/reconcile', () => ({ reconcilePayments }));

vi.mock('../../src/server/db/invariants', async (importOriginal) => ({
  // formatInvariantRun is pure and worth exercising for real — the log lines
  // are the whole output of a red run, and a mock would assert nothing about
  // what an operator actually sees.
  ...(await importOriginal<typeof import('../../src/server/db/invariants')>()),
  runInvariants,
}));

import { runScheduledJobs } from '../../src/server/scheduled';
import type { InvariantRun } from '../../src/server/db/invariants';

const env = {} as Env;

const CLEAN_SWEEP = {
  verificationCodeRows: 3,
  reviewRequestRows: 4,
  tenancyInvitationRows: 2,
};

function run(overrides: Partial<InvariantRun> = {}): InvariantRun {
  return {
    results: [],
    ran: 17,
    pending: 0,
    violated: 0,
    errored: 0,
    healthy: true,
    ...overrides,
  };
}

const VIOLATED = run({
  results: [
    {
      name: 'ownership_overlap',
      meaning: 'two overlapping ownerships rows share owner_party_id + lot_id',
      status: 'violated',
      rowCount: 1,
      sample: [{ a_id: 'o1', b_id: 'o2' }],
    },
  ],
  violated: 1,
  healthy: false,
});

const RECONCILED = {
  skipped: null,
  listed: 2,
  eventListFailed: false,
  pulled: 3,
  failedPulls: [],
  stalePending: [],
};

const NO_ORPHANS = {
  mode: 'report-only',
  documents: [],
  twins: [],
  deleted: 0,
};

describe('the daily scheduled jobs', () => {
  beforeEach(() => {
    cleanupVerificationState.mockReset();
    cleanupSavedReportContent.mockReset();
    cleanupSavedReportContent.mockResolvedValue({ reportRows: 5 });
    runInvariants.mockReset();
    driveKeepalive.mockReset();
    driveKeepalive.mockResolvedValue('skipped');
    sweepR2Orphans.mockReset();
    sweepR2Orphans.mockResolvedValue(NO_ORPHANS);
    reconcilePayments.mockReset();
    reconcilePayments.mockResolvedValue(RECONCILED);
    vi.restoreAllMocks();
  });

  it('runs every job and completes quietly when all are clean', async () => {
    cleanupVerificationState.mockResolvedValue(CLEAN_SWEEP);
    runInvariants.mockResolvedValue(run());

    await expect(runScheduledJobs(env)).resolves.toBeUndefined();

    expect(cleanupVerificationState).toHaveBeenCalledWith(env);
    expect(cleanupSavedReportContent).toHaveBeenCalledWith(env);
    expect(runInvariants).toHaveBeenCalledWith(env);
    expect(driveKeepalive).toHaveBeenCalledWith(env);
    expect(sweepR2Orphans).toHaveBeenCalledWith(env);
    expect(reconcilePayments).toHaveBeenCalledWith(env);
  });

  it('still runs the other jobs when payment reconciliation throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    cleanupVerificationState.mockResolvedValue(CLEAN_SWEEP);
    runInvariants.mockResolvedValue(run());
    reconcilePayments.mockRejectedValue(new Error('D1 unavailable'));

    await expect(runScheduledJobs(env)).rejects.toThrow(
      'scheduled job failed: payments-reconcile',
    );
    expect(cleanupVerificationState).toHaveBeenCalledWith(env);
    expect(cleanupSavedReportContent).toHaveBeenCalledWith(env);
    expect(runInvariants).toHaveBeenCalledWith(env);
    expect(driveKeepalive).toHaveBeenCalledWith(env);
    expect(sweepR2Orphans).toHaveBeenCalledWith(env);
  });

  it('still reconciles payments when the other jobs fail', async () => {
    // A provider outage must not hide an invariant violation, and the reverse.
    vi.spyOn(console, 'error').mockImplementation(() => {});
    cleanupVerificationState.mockRejectedValue(new Error('D1 unavailable'));
    runInvariants.mockResolvedValue(VIOLATED);
    sweepR2Orphans.mockRejectedValue(new Error('R2 unavailable'));

    await expect(runScheduledJobs(env)).rejects.toThrow(
      'scheduled job failed: cleanup, invariants, r2-orphan-sweep',
    );
    expect(reconcilePayments).toHaveBeenCalledWith(env);
  });

  it('logs reconciliation counts and payment ids, and nothing else', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    cleanupVerificationState.mockResolvedValue(CLEAN_SWEEP);
    runInvariants.mockResolvedValue(run());
    reconcilePayments.mockResolvedValue({
      ...RECONCILED,
      stalePending: ['pay-1', 'pay-2'],
    });

    await expect(runScheduledJobs(env)).resolves.toBeUndefined();
    const logged = log.mock.calls
      .map((c) => String(c[0]))
      .filter((line) => line.startsWith('[payments-reconcile]'));
    expect(logged).toEqual([
      '[payments-reconcile] 2 listed fact(s), 3 payment(s) pulled, 0 failed pull(s), 2 newly stale pending',
      '[payments-reconcile] stale pending: pay-1, pay-2',
    ]);
  });

  it('fails the run when a pull or the event list failed, naming the payments', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
    cleanupVerificationState.mockResolvedValue(CLEAN_SWEEP);
    runInvariants.mockResolvedValue(run());
    reconcilePayments.mockResolvedValue({
      ...RECONCILED,
      eventListFailed: true,
      failedPulls: ['pay-3'],
    });

    await expect(runScheduledJobs(env)).rejects.toThrow(
      'scheduled job failed: payments-reconcile',
    );
    expect(error.mock.calls.map((c) => String(c[0]))).toEqual(
      expect.arrayContaining([
        '[payments-reconcile] the provider event list was not recorded; the cursor did not move',
        '[payments-reconcile] failed pulls: pay-3',
      ]),
    );
  });

  it('fails the run when only the event list failed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    cleanupVerificationState.mockResolvedValue(CLEAN_SWEEP);
    runInvariants.mockResolvedValue(run());
    reconcilePayments.mockResolvedValue({
      ...RECONCILED,
      eventListFailed: true,
    });

    await expect(runScheduledJobs(env)).rejects.toThrow(
      'scheduled job failed: payments-reconcile',
    );
  });

  it('says nothing about payments with no provider configured', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    cleanupVerificationState.mockResolvedValue(CLEAN_SWEEP);
    runInvariants.mockResolvedValue(run());
    reconcilePayments.mockResolvedValue({
      ...RECONCILED,
      skipped: 'unconfigured',
    });

    await expect(runScheduledJobs(env)).resolves.toBeUndefined();
    expect(reconcilePayments).toHaveBeenCalledWith(env);
    expect(
      log.mock.calls.filter((c) =>
        String(c[0]).startsWith('[payments-reconcile]'),
      ),
    ).toEqual([]);
  });

  it('logs a skip for the write freeze without failing the run', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    cleanupVerificationState.mockResolvedValue(CLEAN_SWEEP);
    runInvariants.mockResolvedValue(run());
    reconcilePayments.mockResolvedValue({ ...RECONCILED, skipped: 'frozen' });

    await expect(runScheduledJobs(env)).resolves.toBeUndefined();
    expect(log.mock.calls.map((c) => String(c[0]))).toContain(
      '[payments-reconcile] skipped: the write freeze is on',
    );
  });

  it('still runs the other jobs when the R2 orphan sweep fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    cleanupVerificationState.mockResolvedValue(CLEAN_SWEEP);
    runInvariants.mockResolvedValue(run());
    sweepR2Orphans.mockRejectedValue(
      new Error('300 orphans exceed the sanity threshold of 200'),
    );

    await expect(runScheduledJobs(env)).rejects.toThrow(
      'scheduled job failed: r2-orphan-sweep',
    );
    expect(cleanupVerificationState).toHaveBeenCalledWith(env);
    expect(cleanupSavedReportContent).toHaveBeenCalledWith(env);
    expect(runInvariants).toHaveBeenCalledWith(env);
    expect(driveKeepalive).toHaveBeenCalledWith(env);
  });

  it('fails the run past the sanity threshold, still logging the ids', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    cleanupVerificationState.mockResolvedValue(CLEAN_SWEEP);
    runInvariants.mockResolvedValue(run());
    sweepR2Orphans.mockResolvedValue({
      mode: 'over-threshold',
      documents: ['d-1'],
      twins: [],
      deleted: 0,
    });

    await expect(runScheduledJobs(env)).rejects.toThrow(
      'scheduled job failed: r2-orphan-sweep',
    );
    expect(log.mock.calls.map((c) => String(c[0]))).toContain(
      '[r2-orphan-sweep] orphaned files: d-1',
    );
  });

  it('logs the orphan report by document id, without failing the run', async () => {
    // Ids only: a key ends in the filename, and a board filename can name a
    // resident.
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    cleanupVerificationState.mockResolvedValue(CLEAN_SWEEP);
    runInvariants.mockResolvedValue(run());
    sweepR2Orphans.mockResolvedValue({
      mode: 'report-only',
      documents: ['d-1'],
      twins: ['t-1', 't-2'],
      deleted: 0,
    });

    await expect(runScheduledJobs(env)).resolves.toBeUndefined();
    expect(log.mock.calls.map((c) => String(c[0]))).toEqual(
      expect.arrayContaining([
        '[r2-orphan-sweep] report-only: 1 orphaned file(s), 2 orphaned twin(s), 0 deleted',
        '[r2-orphan-sweep] orphaned files: d-1',
        '[r2-orphan-sweep] orphaned twins: t-1, t-2',
      ]),
    );
  });

  it('still runs the other jobs when the Drive keepalive fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    cleanupVerificationState.mockResolvedValue(CLEAN_SWEEP);
    runInvariants.mockResolvedValue(run());
    driveKeepalive.mockRejectedValue(new Error('Google answered 503'));

    await expect(runScheduledJobs(env)).rejects.toThrow(
      'scheduled job failed: drive-keepalive',
    );
    expect(cleanupVerificationState).toHaveBeenCalledWith(env);
    expect(cleanupSavedReportContent).toHaveBeenCalledWith(env);
    expect(runInvariants).toHaveBeenCalledWith(env);
  });

  it('logs a broken Drive connection without failing the run', async () => {
    // Broken is a fact Google decided, for a System Administrator to fix by
    // reconnecting; it is not the job failing (spec 2026-10-18 decision 1).
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    cleanupVerificationState.mockResolvedValue(CLEAN_SWEEP);
    runInvariants.mockResolvedValue(run());
    driveKeepalive.mockResolvedValue('broken');

    await expect(runScheduledJobs(env)).resolves.toBeUndefined();
    expect(error.mock.calls.map((c) => String(c[0]))).toContain(
      '[drive-keepalive] the Drive connection is broken; a System Administrator must reconnect it',
    );
  });

  it('still checks invariants when the cleanup sweep fails', async () => {
    // The independence that matters: a retention sweep breaking must not be
    // what hides a roster invariant violation.
    cleanupVerificationState.mockRejectedValue(new Error('D1 unavailable'));
    runInvariants.mockResolvedValue(run());

    await expect(runScheduledJobs(env)).rejects.toThrow(
      'scheduled job failed: cleanup',
    );
    expect(runInvariants).toHaveBeenCalledWith(env);
  });

  it('still sweeps when an invariant is violated', async () => {
    cleanupVerificationState.mockResolvedValue(CLEAN_SWEEP);
    runInvariants.mockResolvedValue(VIOLATED);

    await expect(runScheduledJobs(env)).rejects.toThrow(
      'scheduled job failed: invariants',
    );
    expect(cleanupVerificationState).toHaveBeenCalledWith(env);
    expect(cleanupSavedReportContent).toHaveBeenCalledWith(env);
  });

  it('still runs the other jobs when report retention fails', async () => {
    cleanupVerificationState.mockResolvedValue(CLEAN_SWEEP);
    cleanupSavedReportContent.mockRejectedValue(new Error('D1 unavailable'));
    runInvariants.mockResolvedValue(run());

    await expect(runScheduledJobs(env)).rejects.toThrow(
      'scheduled job failed: report-retention',
    );
    expect(cleanupVerificationState).toHaveBeenCalledWith(env);
    expect(runInvariants).toHaveBeenCalledWith(env);
  });

  it('names both failures when two jobs fail', async () => {
    cleanupVerificationState.mockRejectedValue(new Error('D1 unavailable'));
    runInvariants.mockResolvedValue(VIOLATED);

    await expect(runScheduledJobs(env)).rejects.toThrow(
      'scheduled job failed: cleanup, invariants',
    );
  });

  it('fails the invocation when the invariant run itself throws', async () => {
    // A check that could not run has proven nothing. Reporting green here
    // would be the one failure mode worse than a violation.
    cleanupVerificationState.mockResolvedValue(CLEAN_SWEEP);
    runInvariants.mockRejectedValue(new Error('no such table: parties'));

    await expect(runScheduledJobs(env)).rejects.toThrow(
      'scheduled job failed: invariants',
    );
  });

  it('logs a violation to the error channel with its rows', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    cleanupVerificationState.mockResolvedValue(CLEAN_SWEEP);
    runInvariants.mockResolvedValue(VIOLATED);

    await expect(runScheduledJobs(env)).rejects.toThrow();

    const logged = error.mock.calls.map((c) => String(c[0]));
    expect(logged).toContain(
      '[invariants] VIOLATED ownership_overlap — 1 row(s): two overlapping ownerships rows share owner_party_id + lot_id',
    );
    expect(logged).toContain('[invariants]   {"a_id":"o1","b_id":"o2"}');
  });

  it('logs a healthy run to the log channel, not the error channel', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    cleanupVerificationState.mockResolvedValue(CLEAN_SWEEP);
    runInvariants.mockResolvedValue(run());

    await runScheduledJobs(env);

    expect(error).not.toHaveBeenCalled();
    expect(log.mock.calls.map((c) => String(c[0]))).toContain(
      '[invariants] 17 checks run, 0 pending, 0 violated, 0 errored',
    );
  });
});

// #736: the Association Calendar refresh, on its own `*/15` cron. The
// calendar module runs for real here; only Google (`fetch`) and KV are fakes.
const CALENDAR_ID = 'association-calendar@example.test';
const NOW_ISO = '2026-12-08T15:00:00.000Z';

/** An in-memory stand-in for the app KV namespace, counting writes per key. */
class FakeKV {
  values = new Map<string, string>();
  writes = new Map<string, number>();
  get(key: string): Promise<string | null> {
    return Promise.resolve(this.values.get(key) ?? null);
  }
  put(key: string, value: string): Promise<void> {
    this.values.set(key, value);
    this.writes.set(key, (this.writes.get(key) ?? 0) + 1);
    return Promise.resolve();
  }
  writesTo(prefix: string): number {
    let n = 0;
    for (const [key, count] of this.writes)
      if (key.startsWith(prefix)) n += count;
    return n;
  }
}

function calendarEnv(overrides: Record<string, unknown> = {}) {
  const kv = new FakeKV();
  const configured = {
    KV: kv,
    PUBLIC_GOOGLE_CALENDAR_ID: CALENDAR_ID,
    GOOGLE_CALENDAR_API_KEY: 'test-calendar-key',
    ...overrides,
  } as unknown as Env;
  return { env: configured, kv };
}

/** The URL of the `n`th request made to Google. */
function requestedUrl(
  stub: { mock: { calls: Parameters<typeof fetch>[] } },
  n: number,
): URL {
  const input = stub.mock.calls[n][0];
  return new URL(input instanceof Request ? input.url : input.toString());
}

const POOL_OPENING = {
  id: 'pool2026',
  status: 'confirmed',
  summary: 'Pool opening',
  description:
    '<p>Bring <b>towels</b> &amp; sunscreen.</p>Details: https://example.com/pool',
  location: 'Clubhouse pool',
  start: { dateTime: '2026-12-12T10:00:00-05:00' },
  end: { dateTime: '2026-12-12T12:00:00-05:00' },
  hangoutLink: 'https://meet.google.com/abc-defg-hij',
};

function apiAnswer(items: unknown[], nextPageToken?: string) {
  return new Response(
    JSON.stringify({
      timeZone: 'America/New_York',
      updated: NOW_ISO,
      ...(nextPageToken ? { nextPageToken } : {}),
      items,
    }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

/** The public feed's address, which #738 reads when the API fails. */
const FEED_URL = `https://calendar.google.com/calendar/ical/${encodeURIComponent(CALENDAR_ID)}/public/basic.ics`;

/** POOL_OPENING as the public `basic.ics` feed holds it. */
const POOL_FEED = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'X-WR-TIMEZONE:America/New_York',
  'BEGIN:VEVENT',
  'DTSTART:20261212T150000Z',
  'DTEND:20261212T170000Z',
  'UID:pool2026@google.com', // fixture-ok: a Google Calendar UID, whose @google.com suffix the reader strips
  'X-GOOGLE-CONFERENCE:https://meet.google.com/abc-defg-hij',
  'LOCATION:Clubhouse pool',
  'SUMMARY:Pool opening',
  'END:VEVENT',
  'END:VCALENDAR',
  '',
].join('\r\n');

/** The URLs requested, in order. */
function requested(stub: { mock: { calls: Parameters<typeof fetch>[] } }) {
  return stub.mock.calls.map((_, n) => requestedUrl(stub, n));
}

/** Answers the Calendar API with `api` and the public feed with `feed`. */
function answering(api: () => Response, feed: () => Response) {
  return (input: Parameters<typeof fetch>[0]) =>
    Promise.resolve(
      String(input instanceof Request ? input.url : input).startsWith(FEED_URL)
        ? feed()
        : api(),
    );
}

/** What the run stored as the cached entry list. */
function storedEntries(kv: FakeKV): unknown[] {
  const raw = kv.values.get('calendar:entries');
  return raw ? (JSON.parse(raw) as { entries: unknown[] }).entries : [];
}

describe('the Association Calendar refresh', () => {
  const fetchStub = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(NOW_ISO));
    fetchStub.mockReset();
    vi.stubGlobal('fetch', fetchStub);
    cleanupVerificationState.mockReset();
    cleanupVerificationState.mockResolvedValue(CLEAN_SWEEP);
    cleanupSavedReportContent.mockReset();
    cleanupSavedReportContent.mockResolvedValue({ reportRows: 0 });
    runInvariants.mockReset();
    runInvariants.mockResolvedValue(run());
    driveKeepalive.mockReset();
    driveKeepalive.mockResolvedValue('skipped');
    sweepR2Orphans.mockReset();
    sweepR2Orphans.mockResolvedValue(NO_ORPHANS);
    reconcilePayments.mockReset();
    reconcilePayments.mockResolvedValue(RECONCILED);
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('runs only the calendar refresh on the */15 cron', async () => {
    const { env: calEnv } = calendarEnv();
    fetchStub.mockResolvedValue(apiAnswer([POOL_OPENING]));

    await expect(
      runScheduledJobs(calEnv, '*/15 * * * *'),
    ).resolves.toBeUndefined();

    expect(fetchStub).toHaveBeenCalledTimes(1);
    expect(cleanupVerificationState).not.toHaveBeenCalled();
    expect(cleanupSavedReportContent).not.toHaveBeenCalled();
    expect(runInvariants).not.toHaveBeenCalled();
    expect(driveKeepalive).not.toHaveBeenCalled();
    expect(sweepR2Orphans).not.toHaveBeenCalled();
    expect(reconcilePayments).not.toHaveBeenCalled();
  });

  it('leaves the calendar alone on the daily cron', async () => {
    const { env: calEnv, kv } = calendarEnv();

    await expect(
      runScheduledJobs(calEnv, '0 7 * * *'),
    ).resolves.toBeUndefined();

    expect(fetchStub).not.toHaveBeenCalled();
    expect(kv.writesTo('calendar:')).toBe(0);
    expect(runInvariants).toHaveBeenCalledWith(calEnv);
  });

  it('skips silently with no calendar ID, even with a key', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { env: calEnv, kv } = calendarEnv({ PUBLIC_GOOGLE_CALENDAR_ID: '' });

    await expect(
      runScheduledJobs(calEnv, '*/15 * * * *'),
    ).resolves.toBeUndefined();

    expect(fetchStub).not.toHaveBeenCalled();
    expect(kv.writesTo('calendar:')).toBe(0);
    expect(error).not.toHaveBeenCalled();
  });

  it('reads an ID with no key from the public feed, and reports the failure every run', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { env: calEnv, kv } = calendarEnv({ GOOGLE_CALENDAR_API_KEY: '' });
    fetchStub.mockImplementation(() =>
      Promise.resolve(new Response(POOL_FEED)),
    );

    await expect(runScheduledJobs(calEnv, '*/15 * * * *')).rejects.toThrow(
      'scheduled job failed: calendar',
    );
    // The API is never asked without a key; the feed needs none.
    expect(requested(fetchStub).map((u) => u.href)).toEqual([FEED_URL]);
    expect(storedEntries(kv)).toEqual([
      expect.objectContaining({ id: 'pool2026', title: 'Pool opening' }),
    ]);
    expect(kv.values.get('calendar:checked-at')).toBe(NOW_ISO);
    expect(error.mock.calls.flat().map(String).join('\n')).toContain(
      'GOOGLE_CALENDAR_API_KEY',
    );

    vi.setSystemTime(new Date('2026-12-08T15:15:00.000Z'));
    await expect(runScheduledJobs(calEnv, '*/15 * * * *')).rejects.toThrow(
      'scheduled job failed: calendar',
    );
    expect(kv.values.get('calendar:checked-at')).toBe(
      '2026-12-08T15:15:00.000Z',
    );
  });

  it('stores the entries and when Google last answered', async () => {
    const { env: calEnv, kv } = calendarEnv();
    fetchStub.mockResolvedValue(apiAnswer([POOL_OPENING]));

    await runScheduledJobs(calEnv, '*/15 * * * *');

    expect(storedEntries(kv)).toEqual([
      {
        id: 'pool2026',
        title: 'Pool opening',
        start: '2026-12-12T15:00:00Z',
        end: '2026-12-12T17:00:00Z',
        allDay: false,
        location: 'Clubhouse pool',
        description:
          'Bring towels & sunscreen.\nDetails: https://example.com/pool',
        meetLink: 'https://meet.google.com/abc-defg-hij',
      },
    ]);
    expect(kv.values.get('calendar:checked-at')).toBe(NOW_ISO);
  });

  it('stores a description that can never hold a tag', async () => {
    const { env: calEnv, kv } = calendarEnv();
    fetchStub.mockResolvedValue(
      apiAnswer([
        {
          ...POOL_OPENING,
          description:
            'Ages 5 &lt; 12.<br>&lt;script&gt;alert(1)&lt;/script&gt; <scr<script>ipt> <script',
        },
      ]),
    );

    await runScheduledJobs(calEnv, '*/15 * * * *');

    const [entry] = storedEntries(kv) as { description: string }[];
    expect(entry.description).not.toMatch(/[<>]/);
    expect(entry.description).toContain('Ages 5 ＜ 12.\n');
    expect(entry.description).toContain('＜script＞alert(1)＜/script＞');
  });

  it('rewrites the entries only when they change, but records every answer', async () => {
    const { env: calEnv, kv } = calendarEnv();
    fetchStub.mockImplementation(() =>
      Promise.resolve(apiAnswer([POOL_OPENING])),
    );

    await runScheduledJobs(calEnv, '*/15 * * * *');
    vi.setSystemTime(new Date('2026-12-08T15:15:00.000Z'));
    await runScheduledJobs(calEnv, '*/15 * * * *');

    expect(kv.writes.get('calendar:entries')).toBe(1);
    expect(kv.writes.get('calendar:checked-at')).toBe(2);
    expect(kv.values.get('calendar:checked-at')).toBe(
      '2026-12-08T15:15:00.000Z',
    );

    fetchStub.mockImplementation(() =>
      Promise.resolve(
        apiAnswer([{ ...POOL_OPENING, summary: 'Pool opening (moved)' }]),
      ),
    );
    await runScheduledJobs(calEnv, '*/15 * * * *');

    expect(kv.writes.get('calendar:entries')).toBe(2);
    expect(storedEntries(kv)).toEqual([
      expect.objectContaining({ title: 'Pool opening (moved)' }),
    ]);
  });

  it('falls back to the public feed when the API fails, and still reports the failure', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { env: calEnv, kv } = calendarEnv();
    fetchStub.mockImplementation(
      answering(
        () => new Response('nope', { status: 403 }),
        () => new Response(POOL_FEED),
      ),
    );

    await expect(runScheduledJobs(calEnv, '*/15 * * * *')).rejects.toThrow(
      'scheduled job failed: calendar',
    );

    expect(requested(fetchStub).map((u) => u.origin)).toEqual([
      'https://www.googleapis.com',
      'https://calendar.google.com',
    ]);
    expect(storedEntries(kv)).toEqual([
      {
        id: 'pool2026',
        title: 'Pool opening',
        start: '2026-12-12T15:00:00Z',
        end: '2026-12-12T17:00:00Z',
        allDay: false,
        location: 'Clubhouse pool',
        description: null,
        meetLink: 'https://meet.google.com/abc-defg-hij',
      },
    ]);
    expect(kv.values.get('calendar:checked-at')).toBe(NOW_ISO);
    // The API's status is logged; the key never is.
    const logged = error.mock.calls.flat().map(String).join('\n');
    expect(logged).toContain('403');
    expect(logged).not.toContain('test-calendar-key');

    // The feed copy follows the same only-on-change rule.
    vi.setSystemTime(new Date('2026-12-08T15:15:00.000Z'));
    await expect(runScheduledJobs(calEnv, '*/15 * * * *')).rejects.toThrow(
      'scheduled job failed: calendar',
    );
    expect(kv.writes.get('calendar:entries')).toBe(1);
    expect(kv.writes.get('calendar:checked-at')).toBe(2);
  });

  it('keeps the last good copy when the API and the feed both fail, and reports the failure', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { env: calEnv, kv } = calendarEnv();
    fetchStub.mockResolvedValueOnce(apiAnswer([POOL_OPENING]));
    await runScheduledJobs(calEnv, '*/15 * * * *');
    const before = new Map(kv.values);

    vi.setSystemTime(new Date('2026-12-08T15:15:00.000Z'));
    fetchStub.mockImplementation(
      answering(
        () => new Response('nope', { status: 403 }),
        () => new Response('gone', { status: 404 }),
      ),
    );
    await expect(runScheduledJobs(calEnv, '*/15 * * * *')).rejects.toThrow(
      'scheduled job failed: calendar',
    );

    expect(kv.values).toEqual(before);
    // Both statuses are logged; the key never is.
    const logged = error.mock.calls.flat().map(String).join('\n');
    expect(logged).toContain('403');
    expect(logged).toContain('404');
    expect(logged).not.toContain('test-calendar-key');
  });

  it('treats an unreadable answer from either source as a failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { env: calEnv, kv } = calendarEnv();
    fetchStub.mockImplementation(() =>
      Promise.resolve(new Response('<html>', { status: 200 })),
    );

    await expect(runScheduledJobs(calEnv, '*/15 * * * *')).rejects.toThrow(
      'scheduled job failed: calendar',
    );
    expect(fetchStub).toHaveBeenCalledTimes(2);
    expect(kv.writesTo('calendar:')).toBe(0);
  });

  it('asks Google for the display fields only, in a request of its own', async () => {
    const { env: calEnv } = calendarEnv();
    fetchStub.mockResolvedValue(apiAnswer([]));

    await runScheduledJobs(calEnv, '*/15 * * * *');

    const [input, init] = fetchStub.mock.calls[0];
    const url = requestedUrl(fetchStub, 0);
    expect(url.origin + url.pathname).toBe(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(CALENDAR_ID)}/events`,
    );
    expect(url.searchParams.get('fields')).toBe(
      'timeZone,updated,nextPageToken,items(id,status,summary,description,location,start,end,recurringEventId,originalStartTime,hangoutLink,conferenceData(entryPoints(entryPointType,uri)))',
    );
    expect(url.search).not.toMatch(/organizer|creator|attendees/);
    expect(url.searchParams.get('singleEvents')).toBe('true');
    expect(url.searchParams.get('orderBy')).toBe('startTime');
    expect(url.searchParams.get('key')).toBe('test-calendar-key');
    // From the first of this month through six months ahead, padded a day
    // each side so no Eastern-time entry at either edge is missed.
    expect(url.searchParams.get('timeMin')).toBe('2026-11-30T00:00:00Z');
    expect(url.searchParams.get('timeMax')).toBe('2027-07-02T00:00:00Z');
    // A fresh request: nothing from an incoming request is forwarded.
    expect(input).not.toBeInstanceOf(Request);
    expect(
      [...new Headers(init?.headers).keys()].filter((k) => k !== 'accept'),
    ).toEqual([]);
  });

  it('follows the next page of entries', async () => {
    const { env: calEnv, kv } = calendarEnv();
    fetchStub
      .mockResolvedValueOnce(apiAnswer([POOL_OPENING], 'page-2'))
      .mockResolvedValueOnce(
        apiAnswer([{ ...POOL_OPENING, id: 'pool2026b', summary: 'Swim meet' }]),
      );

    await runScheduledJobs(calEnv, '*/15 * * * *');

    expect(fetchStub).toHaveBeenCalledTimes(2);
    expect(requestedUrl(fetchStub, 1).searchParams.get('pageToken')).toBe(
      'page-2',
    );
    expect(storedEntries(kv)).toHaveLength(2);
  });

  it('keeps all-day dates and video links, and drops cancelled and untitled entries', async () => {
    const { env: calEnv, kv } = calendarEnv();
    fetchStub.mockResolvedValue(
      apiAnswer([
        {
          id: 'cleanup',
          status: 'confirmed',
          summary: 'Neighborhood cleanup',
          start: { date: '2026-12-19' },
          end: { date: '2026-12-20' },
          conferenceData: {
            entryPoints: [
              { entryPointType: 'phone', uri: 'tel:+1-555-555-0100' },
              { entryPointType: 'video', uri: 'https://meet.google.com/xyz' },
            ],
          },
        },
        { ...POOL_OPENING, id: 'gone', status: 'cancelled' },
        { ...POOL_OPENING, id: 'busy', summary: undefined },
        {
          ...POOL_OPENING,
          id: 'sneaky',
          hangoutLink: 'javascript:alert(1)',
        },
      ]),
    );

    await runScheduledJobs(calEnv, '*/15 * * * *');

    expect(storedEntries(kv)).toEqual([
      {
        id: 'cleanup',
        title: 'Neighborhood cleanup',
        start: '2026-12-19',
        end: '2026-12-20',
        allDay: true,
        location: null,
        description: null,
        meetLink: 'https://meet.google.com/xyz',
      },
      expect.objectContaining({ id: 'sneaky', meetLink: null }),
    ]);
  });
});
