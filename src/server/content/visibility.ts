import {
  and,
  eq,
  inArray,
  isNotNull,
  lte,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { AuthContext, Role } from '../authz/guards';
import type {
  ElectionStatus,
  ResolutionStatus,
  Visibility,
} from '../../lib/types';
import { announcements, documents } from '../db/schema';
import { TENANT_ACCESS_ENABLED_SQL } from '../roster/tenancy';

const VIS_RANK: Record<Visibility, number> = {
  public: 0,
  homeowner: 1,
  board: 2,
};
const ROLE_RANK: Record<Role, number> = { visitor: 0, homeowner: 1, board: 2 };

export function tierAllows(role: Role, visibility: Visibility): boolean {
  return (ROLE_RANK[role] ?? 0) >= VIS_RANK[visibility];
}

export function visibleTiers(role: Role): Visibility[] {
  const rank = ROLE_RANK[role] ?? 0;
  return (['public', 'homeowner', 'board'] as Visibility[]).filter(
    (v) => VIS_RANK[v] <= rank,
  );
}

/** Who is reading. `null` is an anonymous visitor. */
export type DocumentReader = Pick<AuthContext, 'contentTier' | 'capabilities'>;

/**
 * The one answer to "may this reader see this document" (#294, ADR 0028), as
 * a condition on `documents`. The list and the download both filter with it,
 * so they can never disagree about a document.
 *
 * A tenant's `contentTier` stays `visitor`. Holding `tenant` adds the
 * Tenant-Visible documents, and only while both gates are on: the gate is
 * read inside the query, so turning it off takes effect on the next request.
 */
export function documentVisibleTo(reader: DocumentReader | null): SQL {
  const byTier = inArray(
    documents.visibility,
    visibleTiers(reader?.contentTier ?? 'visitor'),
  );
  if (!reader?.capabilities.has('tenant')) return byTier;
  return or(
    byTier,
    and(eq(documents.tenantVisible, true), sql.raw(TENANT_ACCESS_ENABLED_SQL)),
  )!;
}

/**
 * The announcement reader predicate (#729): Published only, a Publish Day of
 * today's Association Day or earlier. Drafts and Scheduled posts are absent
 * from every reader, a board caller's included; only the admin list returns
 * them. `fetchAnnouncementsFor` and Site Search (#734) both filter with it.
 */
export function publishedBy(today: string): SQL {
  return and(
    isNotNull(announcements.publishOn),
    lte(announcements.publishOn, today),
  )!;
}

/**
 * Elections that are a settled record, one way or another: a closed (tallied
 * but not yet certified) or certified election. Never relaxed for a board
 * caller: see `fetchElectionsFor`'s doc comment for why. Site Search (#734)
 * filters elections with the same list.
 */
export const RECORDED_ELECTION_STATUSES: ElectionStatus[] = [
  'closed',
  'certified',
];

/**
 * Every resolution a reader may see: adopted ones, whether still in force or
 * not. An allow-list, so a status added later stays hidden until it is named
 * here. `/resolutions?status=all` and Site Search (#734) both read it.
 */
export const PUBLIC_RESOLUTION_STATUSES: ResolutionStatus[] = [
  'in_force',
  'superseded',
  'repealed',
];
