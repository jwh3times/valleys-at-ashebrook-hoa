// Pure helpers the `pages` harness and its unit test share: the known-
// violations list, and which routes a change screenshots.

import type { PageRoute } from './routes.ts';

/**
 * One known finding: a page and a rule. Rules are axe rule ids, plus the
 * harness's own checks: NO_JS_RULE, REFLOW_RULE and MOTION_RULE.
 */
export interface Finding {
  page: string;
  rule: string;
}

/** The page's main content is missing with JavaScript off. */
export const NO_JS_RULE = 'no-js-main-content';
/** The page scrolls horizontally at 320 px wide. */
export const REFLOW_RULE = 'reflow-320';
/** An animation is still running after load under reduced motion. */
export const MOTION_RULE = 'reduced-motion';

export const findingKey = (f: Finding): string => `${f.page} × ${f.rule}`;

/** Findings in `observed` that the known list does not name. */
export function newFindings(observed: Finding[], known: Finding[]): Finding[] {
  const knownKeys = new Set(known.map(findingKey));
  return dedupe(observed).filter((f) => !knownKeys.has(findingKey(f)));
}

/** Known entries no scan reported: fixed, so they must come off the list. */
export function staleFindings(
  known: Finding[],
  observed: Finding[],
): Finding[] {
  const seen = new Set(observed.map(findingKey));
  return known.filter((f) => !seen.has(findingKey(f)));
}

/**
 * Entries `current` adds over `base`. The list may only shrink, so any entry
 * here fails the check. With no list on the base (the PR that adds the job),
 * there is nothing to compare against.
 */
export function addedFindings(
  current: Finding[],
  base: Finding[] | null,
): Finding[] {
  if (base === null) return [];
  return newFindings(current, base);
}

export function dedupe(findings: Finding[]): Finding[] {
  const out = new Map<string, Finding>();
  for (const f of findings) out.set(findingKey(f), f);
  return [...out.values()];
}

/** Parses the checked-in list, refusing anything but `{ page, rule }` rows. */
export function parseKnownList(json: string): Finding[] {
  const parsed: unknown = JSON.parse(json);
  if (!Array.isArray(parsed)) {
    throw new Error('known-violations.json must be an array');
  }
  return parsed.map((row, i) => {
    if (
      typeof row !== 'object' ||
      row === null ||
      typeof (row as Finding).page !== 'string' ||
      typeof (row as Finding).rule !== 'string' ||
      Object.keys(row).length !== 2
    ) {
      throw new Error(
        `known-violations.json row ${i} must be exactly { "page", "rule" }`,
      );
    }
    return { page: (row as Finding).page, rule: (row as Finding).rule };
  });
}

/**
 * Paths whose change can repaint every page: shared components, layouts,
 * styles, client helpers, static assets and the Astro config.
 */
const SHARED_UI = [
  'src/components/',
  'src/layouts/',
  'src/styles/',
  'src/lib/',
  'public/',
  'astro.config.mjs',
];

/**
 * The routes a change screenshots: every route when it touches shared UI,
 * otherwise the routes of the page files it touches. A change to neither
 * (docs, tests, server-only code) screenshots nothing.
 */
export function screenshotRoutes(
  changedFiles: string[],
  routes: PageRoute[],
): PageRoute[] {
  const files = changedFiles.map((f) => f.replace(/\\/g, '/'));
  if (files.some((f) => SHARED_UI.some((p) => f.startsWith(p)))) {
    return routes;
  }
  const pages = new Set(files);
  return routes.filter((route) => pages.has(route.file));
}
