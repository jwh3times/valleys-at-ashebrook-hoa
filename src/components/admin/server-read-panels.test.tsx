// The three server-read panels (#747) given the `initial` their page read on
// the server: each renders it at once, without a mount fetch, and dates it on
// the Association Day (America/New_York) rather than in the runtime's own
// zone, because the server HTML (a Worker, in UTC) and the browser's
// hydration must render the same text. The file runs in Asia/Tokyo, where the
// fixture's instant is already the 15th, so a date formatted in the runtime's
// zone shows here as the wrong day.
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { render, screen } from '@testing-library/react';
import type { AccessDenialRow, ReviewFlagRow } from '../../lib/roster-admin';
import type { ReportPage } from '../../lib/reports';

const h = vi.hoisted(() => ({
  fetchReviewFlags: vi.fn(),
  fetchRedactions: vi.fn(),
  fetchAccessDenials: vi.fn(),
  fetchAuditIntegrity: vi.fn(),
  fetchReports: vi.fn(),
}));

vi.mock('../../lib/roster-admin', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/roster-admin')>()),
  fetchReviewFlags: h.fetchReviewFlags,
  fetchRedactions: h.fetchRedactions,
  fetchAccessDenials: h.fetchAccessDenials,
  fetchAuditIntegrity: h.fetchAuditIntegrity,
}));

vi.mock('../../lib/admin', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/admin')>()),
  fetchReports: h.fetchReports,
}));

import ReviewPanel from './ReviewPanel';
import ReportsManager from './ReportsManager';
import CompliancePanel from './CompliancePanel';

/** 03:00 UTC on 15 January 2026: noon on the 15th in Tokyo, still 10 PM on
 * the 14th in America/New_York. */
const INSTANT = Date.UTC(2026, 0, 15, 3);

let savedZone: string | undefined;

beforeAll(() => {
  savedZone = process.env.TZ;
  process.env.TZ = 'Asia/Tokyo';
});

afterAll(() => {
  if (savedZone === undefined) delete process.env.TZ;
  else process.env.TZ = savedZone;
});

beforeEach(() => {
  vi.resetAllMocks();
});

const flag: ReviewFlagRow = {
  id: 'flag-1',
  category: 'vote_reset_on_transfer',
  status: 'open',
  openedAt: INSTANT,
  resolvedAt: null,
  resolutionCode: null,
  sourceEventId: 'ev-1',
  sourceEvent: {
    eventKind: 'review_flag_opened',
    family: 'review',
    recordedAt: INSTANT,
    actorKind: 'system',
    actorAccountId: null,
    automaticCause: 'transfer',
  },
  impacted: { kind: 'member_vote', id: 'vote-1' },
};

const page: ReportPage = {
  items: [
    {
      id: 'report-1',
      topic: 'Pool rules summary',
      templateKey: null,
      createdAt: new Date(INSTANT).toISOString(),
      createdBy: 'board-1',
    },
  ],
  nextCursor: null,
};

const denial: AccessDenialRow = {
  id: 'ev-2',
  recorded_at: INSTANT,
  actor_account_id: 'acct-admin',
  event_kind: 'access_revoked',
  access_grant_id: null,
  target_account_id: 'acct-other',
  grant_type: 'board',
  requested_action: 'revoke',
  reason_code: null,
};

describe('server-read panels given their initial read', () => {
  it('run where the fixture instant is already the 15th', () => {
    // Without this the date checks below could not tell the zones apart.
    expect(new Date(INSTANT).getDate()).toBe(15);
  });

  it('Review renders its queue at once, dated on the Association Day', () => {
    render(<ReviewPanel initial={[flag]} />);
    expect(screen.getByText(/Opened Jan 14, 2026/)).toBeInTheDocument();
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument();
    expect(h.fetchReviewFlags).not.toHaveBeenCalled();
  });

  it('Reports renders its first page at once, dated on the Association Day', () => {
    render(<ReportsManager initial={page} />);
    expect(
      screen.getByRole('button', { name: 'Open report: Pool rules summary' }),
    ).toBeInTheDocument();
    expect(screen.getByText('1/14/2026')).toBeInTheDocument();
    expect(h.fetchReports).not.toHaveBeenCalled();
  });

  it('Compliance renders its record at once, dated on the Association Day', () => {
    render(
      <CompliancePanel
        initial={{
          redactions: { compliance: [], tasks: [] },
          denials: [denial],
          integrity: { auditViolations: [], boardEligibilityViolations: [] },
        }}
      />,
    );
    expect(screen.getByText('Access denials')).toBeInTheDocument();
    expect(screen.getByText(/Jan 14, 2026/)).toBeInTheDocument();
    expect(h.fetchAccessDenials).not.toHaveBeenCalled();
  });

  it('Compliance shows the capability card for a record the server withheld', () => {
    render(<CompliancePanel initial={null} />);
    expect(
      screen.getByText(/requires system administrator access/i),
    ).toBeInTheDocument();
    expect(screen.queryByText('Access denials')).not.toBeInTheDocument();
    expect(h.fetchRedactions).not.toHaveBeenCalled();
    expect(h.fetchAccessDenials).not.toHaveBeenCalled();
    expect(h.fetchAuditIntegrity).not.toHaveBeenCalled();
  });
});
