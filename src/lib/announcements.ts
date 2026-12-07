// Announcement Categories as readers see them (#728): which categories a
// caller's announcements fall under, which one a `?category=` value picks, and
// where each category's list lives. Every helper takes the announcements the
// caller may already read, so a category with nothing readable in it never
// becomes a tab, and opening one by its URL shows All. It also derives each
// post's Draft / Scheduled / Published state from its Publish Day (#729).
import {
  ANNOUNCEMENT_CATEGORY_KEYS,
  parseAnnouncementCategory,
  type AnnouncementAction,
  type AnnouncementCategory,
  type AnnouncementState,
} from './types';
import { dayOfMonth, shortMonth } from './format';

interface Categorised {
  category: string;
}

/** The categories these announcements fall under, in tab order. */
export function categoriesIn(
  items: readonly Categorised[],
): AnnouncementCategory[] {
  return ANNOUNCEMENT_CATEGORY_KEYS.filter((key) =>
    items.some((a) => a.category === key),
  );
}

/** The announcements under one category, in the order given. */
export function inCategory<T extends Categorised>(
  items: readonly T[],
  category: AnnouncementCategory,
): T[] {
  return items.filter((a) => a.category === category);
}

/**
 * The category a `?category=` value picks among these announcements, or
 * undefined for All: an unknown value, and a category with nothing readable
 * in it, both show All.
 */
export function chosenCategory(
  value: string | null | undefined,
  items: readonly Categorised[],
): AnnouncementCategory | undefined {
  const key = parseAnnouncementCategory(value);
  return key && items.some((a) => a.category === key) ? key : undefined;
}

/**
 * An announcement's state (#729) on `today`, an Association Day: no Publish
 * Day is a Draft, a later one is Scheduled, today or earlier is Published.
 * ISO days compare correctly as strings.
 */
export function announcementState(
  publishOn: string | null,
  today: string,
): AnnouncementState {
  if (publishOn === null) return 'draft';
  return publishOn > today ? 'scheduled' : 'published';
}

/**
 * The actions each state offers, in the editor's order: spec #715's editor
 * table. The admin route checks an action against the same table, so a post
 * that changed state since the editor loaded it answers 409.
 */
export const ACTIONS_OFFERED: Record<
  AnnouncementState,
  readonly AnnouncementAction[]
> = {
  draft: ['save', 'publish', 'schedule'],
  scheduled: ['save', 'publish', 'draft'],
  published: ['save', 'unpublish'],
};

/**
 * Whether taking `action` in `state` leaves the post Scheduled or Published,
 * which needs every field (migration 0048's CHECK). A draft may keep gaps.
 */
export function needsEveryField(
  action: AnnouncementAction,
  state: AnnouncementState,
): boolean {
  if (action === 'draft' || action === 'unpublish') return false;
  return !(action === 'save' && state === 'draft');
}

/** What the route and the editor say when a field is missing. */
export const INCOMPLETE_ANNOUNCEMENT =
  'Publishing or scheduling needs a message, a visibility and a category';

/** The admin list's status: Draft, "Scheduled · Dec 5" or Published. */
export function announcementStateLabel(post: {
  state: AnnouncementState;
  publishOn: string | null;
}): string {
  if (post.state === 'scheduled' && post.publishOn)
    return `Scheduled · ${shortMonth(post.publishOn)} ${dayOfMonth(post.publishOn)}`;
  return post.state === 'draft' ? 'Draft' : 'Published';
}

/** `/announcements`, or `/announcements?category=<key>` for one category. */
export function announcementsHref(category?: AnnouncementCategory): string {
  return category ? `/announcements?category=${category}` : '/announcements';
}
