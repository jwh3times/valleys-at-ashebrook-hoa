// Announcement Categories as readers see them (#728): which categories a
// caller's announcements fall under, which one a `?category=` value picks, and
// where each category's list lives. Every helper takes the announcements the
// caller may already read, so a category with nothing readable in it never
// becomes a tab, and opening one by its URL shows All.
import {
  ANNOUNCEMENT_CATEGORY_KEYS,
  parseAnnouncementCategory,
  type AnnouncementCategory,
} from './types';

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

/** `/announcements`, or `/announcements?category=<key>` for one category. */
export function announcementsHref(category?: AnnouncementCategory): string {
  return category ? `/announcements?category=${category}` : '/announcements';
}
