// PROTOTYPE (#665, map #660): throwaway. Lives only on the prototype/665-interactive-parts branch.
// Shared data model for the calendar and library variants. Sample content only: there are no
// server-side calendar events yet (the calendar source is an open map ticket), and local D1
// has no documents, so the library falls back to SAMPLE_DOCS when the real read is empty.

export interface CalEvent {
  title: string;
  time: string;
}

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const pad = (n: number) => String(n).padStart(2, '0');
export const monthKey = (y: number, m: number) => `${y}-${pad(m + 1)}`;
export const dayKey = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

/** The paging window: this month and the next two, as on the canvas. */
export function windowMonths(today: Date) {
  return [0, 1, 2].map((i) => {
    const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
    return { y: d.getFullYear(), m: d.getMonth(), key: monthKey(d.getFullYear(), d.getMonth()) };
  });
}

/** Synthetic events placed relative to the window so the prototype works on any date. */
export function sampleEvents(today: Date): Record<string, CalEvent[]> {
  const ev: Record<string, CalEvent[]> = {};
  for (const { y, m } of windowMonths(today)) {
    ev[dayKey(y, m, 9)] = [{ title: 'Board meeting', time: '7:00 PM · Google Meet' }];
    ev[dayKey(y, m, 14)] = [{ title: 'Architectural committee', time: '6:30 PM · Google Meet' }];
    if (m % 2 === 0)
      ev[dayKey(y, m, 21)] = [
        { title: 'Pool committee', time: '6:00 PM · Clubhouse' },
        { title: 'Yard of the month judging', time: 'All day' },
      ];
  }
  return ev;
}

export interface Cell {
  day: number;
  key: string;
  events: CalEvent[];
  today: boolean;
  selected: boolean;
  label: string; // accessible name: "December 9, Board meeting, today"
}
export interface MonthModel {
  key: string;
  label: string;
  weeks: (Cell | null)[][];
  prev: string | null;
  next: string | null;
  selected: string | null;
  selectedLabel: string;
  selectedEvents: CalEvent[];
}

/** Build one month's grid. `month`/`day` come straight from the query string and are clamped. */
export function buildMonth(
  today: Date,
  events: Record<string, CalEvent[]>,
  month: string | null,
  day: string | null,
): MonthModel {
  const win = windowMonths(today);
  const idx = Math.max(0, win.findIndex((w) => w.key === month));
  const { y, m, key } = win[idx];
  const todayKey = dayKey(today.getFullYear(), today.getMonth(), today.getDate());
  const inMonth = (k: string | null) => !!k && k.startsWith(key + '-');
  // Default selection: the requested day if it is in this month, else today, else the first event day.
  const firstEvent = Object.keys(events).sort().find((k) => inMonth(k)) ?? null;
  const selected = inMonth(day) ? day : inMonth(todayKey) ? todayKey : firstEvent;
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const cells: (Cell | null)[] = Array.from({ length: first }, () => null);
  for (let d = 1; d <= days; d++) {
    const k = dayKey(y, m, d);
    const evs = events[k] ?? [];
    cells.push({
      day: d,
      key: k,
      events: evs,
      today: k === todayKey,
      selected: k === selected,
      label:
        `${MONTH_NAMES[m]} ${d}` +
        (evs.length ? `, ${evs.map((e) => e.title).join(', ')}` : '') +
        (k === todayKey ? ', today' : ''),
    });
  }
  while (cells.length % 7) cells.push(null);
  const weeks: (Cell | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  const sd = selected ? Number(selected.slice(8)) : 0;
  return {
    key,
    label: `${MONTH_NAMES[m]} ${y}`,
    weeks,
    prev: idx > 0 ? win[idx - 1].key : null,
    next: idx < win.length - 1 ? win[idx + 1].key : null,
    selected,
    selectedLabel: selected ? `${MONTH_NAMES[m]} ${sd}` : 'Pick a day',
    selectedEvents: selected ? (events[selected] ?? []) : [],
  };
}

/** Rebuild a URL keeping every other param (variant included), with a fragment. */
export function hrefWith(url: URL, set: Record<string, string | null>, hash = '') {
  const u = new URL(url);
  for (const [k, v] of Object.entries(set)) {
    if (v === null || v === '') u.searchParams.delete(k);
    else u.searchParams.set(k, v);
  }
  return u.pathname + u.search + hash;
}

// ---------------------------------------------------------------- library

export interface LibDoc {
  id: string;
  title: string;
  category: string;
  updatedAt: string;
  visibility: 'public' | 'homeowner' | 'board';
}

export const SAMPLE_DOCS: LibDoc[] = [
  { id: 'sample-ccr', title: 'Declaration of covenants, conditions and restrictions', category: 'Governing Documents', updatedAt: '2001-03-01T00:00:00.000Z', visibility: 'public' },
  { id: 'sample-bylaws', title: 'Bylaws', category: 'Governing Documents', updatedAt: '2001-03-02T00:00:00.000Z', visibility: 'public' },
  { id: 'sample-guide', title: 'Architectural guidelines', category: 'Policies', updatedAt: '2026-06-01T00:00:00.000Z', visibility: 'public' },
  { id: 'sample-arform', title: 'Architectural review request form', category: 'Forms', updatedAt: '2026-11-12T00:00:00.000Z', visibility: 'public' },
  { id: 'sample-howto', title: 'How to submit an architectural request', category: 'FAQs & How-To', updatedAt: '2026-09-10T00:00:00.000Z', visibility: 'public' },
  { id: 'sample-budget', title: 'Draft 2027 operating budget', category: 'Budgets', updatedAt: '2026-11-03T00:00:00.000Z', visibility: 'homeowner' },
  { id: 'sample-q3', title: 'Third-quarter 2026 financial report', category: 'Financial Reports', updatedAt: '2026-10-15T00:00:00.000Z', visibility: 'homeowner' },
  { id: 'sample-ins', title: 'Master insurance certificate', category: 'Insurance', updatedAt: '2026-04-01T00:00:00.000Z', visibility: 'homeowner' },
  { id: 'sample-min11', title: 'Board meeting minutes, November 2026', category: 'Meetings', updatedAt: '2026-11-18T00:00:00.000Z', visibility: 'public' },
  { id: 'sample-min10', title: 'Board meeting minutes, October 2026', category: 'Meetings', updatedAt: '2026-10-20T00:00:00.000Z', visibility: 'public' },
  { id: 'sample-plat', title: 'Recorded plat map', category: 'Maps & Deeds', updatedAt: '2001-03-03T00:00:00.000Z', visibility: 'public' },
];

export type Sort = 'new' | 'az';
export interface LibState {
  q: string;
  cat: string; // '' = all
  tier: '' | 'public' | 'homeowner';
  sort: Sort;
  doc: string | null;
}

export function readLibState(url: URL): LibState {
  const p = url.searchParams;
  const tier = p.get('tier');
  return {
    q: (p.get('q') ?? '').trim(),
    cat: p.get('cat') ?? '',
    tier: tier === 'public' || tier === 'homeowner' ? tier : '',
    sort: p.get('sort') === 'az' ? 'az' : 'new',
    doc: p.get('doc'),
  };
}

export function filterDocs(docs: LibDoc[], s: LibState) {
  const q = s.q.toLowerCase();
  const base = docs.filter(
    (d) =>
      (!q || (d.title + ' ' + d.category).toLowerCase().includes(q)) &&
      (!s.tier || d.visibility === s.tier),
  );
  const list = base
    .filter((d) => !s.cat || d.category === s.cat)
    .sort((a, b) => (s.sort === 'az' ? a.title.localeCompare(b.title) : b.updatedAt.localeCompare(a.updatedAt)));
  const counts: Record<string, number> = { '': base.length };
  for (const d of base) counts[d.category] = (counts[d.category] ?? 0) + 1;
  return { list, counts };
}

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
