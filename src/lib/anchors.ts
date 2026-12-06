// The in-page anchors list entries carry (#723), so a search result or a
// shared link can land on one. The List pages build them here, and so should
// anything that links to an entry, such as Site Search (#734), so the two
// cannot drift. A link puts the anchor through `encodeURIComponent`.

/**
 * `/documents#c-<category>`: a library category's heading (#727), until #733
 * gives each category a view of its own. Lower case, with each run of other
 * characters one dash: "FAQs & How-To" is `c-faqs-how-to`.
 */
export function documentCategoryAnchor(category: string): string {
  const slug = category
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `c-${slug}`;
}

/** `/announcements#a-<id>`. */
export function announcementAnchor(id: string): string {
  return `a-${id}`;
}

/**
 * `/resolutions#r-<number>`. A resolution's number is free text, and an `id`
 * holds no whitespace, so each run of whitespace becomes one dash: two
 * numbers that differ only there ("R 2026 B" and "R-2026-B") share an anchor.
 *
 * `/resolutions` shows only the resolutions in force, so a link to a
 * superseded or repealed one goes to `/resolutions?status=all#r-<number>`.
 */
export function resolutionAnchor(number: string): string {
  return `r-${number.trim().replace(/\s+/g, '-')}`;
}
