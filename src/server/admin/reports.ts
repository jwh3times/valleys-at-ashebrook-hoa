// The Reports panel's read (#747, spec #715): one page of the saved-report
// history, newest first. Server-only: `GET /api/admin/reports` and the
// `/admin/reports` page both call it after their own board check, the page
// for the panel's first view, the route for "Load more" and the reload after
// a generate or delete.
import { and, desc, eq, lt, or } from 'drizzle-orm';
import { getDb } from '../db/client';
import { reports } from '../db/schema';
import { REPORT_PAGE_SIZE, type ReportPage } from '../../lib/reports';

/** Where a page resumes: the last row of the page before it. */
export interface ReportCursor {
  createdAt: number;
  id: string;
}

function encodeCursor(cursor: ReportCursor): string {
  return btoa(JSON.stringify(cursor))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

/** The cursor a `nextCursor` names, or null for one this module never wrote. */
export function decodeReportCursor(raw: string): ReportCursor | null {
  try {
    const base64 = raw.replaceAll('-', '+').replaceAll('_', '/');
    const parsed: unknown = JSON.parse(
      atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')),
    );
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !('createdAt' in parsed) ||
      !('id' in parsed) ||
      typeof parsed.createdAt !== 'number' ||
      !Number.isSafeInteger(parsed.createdAt) ||
      typeof parsed.id !== 'string' ||
      parsed.id === ''
    )
      return null;
    return { createdAt: parsed.createdAt, id: parsed.id };
  } catch {
    return null;
  }
}

/** One page of saved reports, newest first, with the cursor for the next. */
export async function listReports(
  env: Env,
  {
    limit = REPORT_PAGE_SIZE,
    after = null,
  }: { limit?: number; after?: ReportCursor | null } = {},
): Promise<ReportPage> {
  const rows = await getDb(env)
    .select({
      id: reports.id,
      topic: reports.topic,
      templateKey: reports.templateKey,
      createdAt: reports.createdAt,
      createdBy: reports.createdBy,
    })
    .from(reports)
    .where(
      after
        ? or(
            lt(reports.createdAt, new Date(after.createdAt)),
            and(
              eq(reports.createdAt, new Date(after.createdAt)),
              lt(reports.id, after.id),
            ),
          )
        : undefined,
    )
    .orderBy(desc(reports.createdAt), desc(reports.id))
    .limit(limit + 1);
  const pageRows = rows.slice(0, limit);
  const last = pageRows.at(-1);
  return {
    items: pageRows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
    nextCursor:
      rows.length > limit && last
        ? encodeCursor({ createdAt: last.createdAt.getTime(), id: last.id })
        : null,
  };
}
