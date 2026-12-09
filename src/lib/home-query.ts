// The home page's URL state (#737). Two islands on `/` each keep a state in
// the query: the announcement tab (`category`, #728) and the month calendar's
// month and day (`month`, `day`). Each one's links, and each URL it writes in
// place, carry the other's state too, so the URL always names what the page
// shows and the server renders the same page from it. Client-safe.

export interface HomeQuery {
  category?: string;
  month?: string;
  day?: string;
}

/** `/?category=…&month=…&day=…#<section>`, leaving out what is unset. */
export function homeHref(query: HomeQuery, section: 'news' | 'cal'): string {
  const params = new URLSearchParams();
  if (query.category) params.set('category', query.category);
  if (query.month) params.set('month', query.month);
  if (query.day) params.set('day', query.day);
  const search = params.toString();
  return `/${search ? `?${search}` : ''}#${section}`;
}

/** The home state the address bar holds now, as the other island last wrote it. */
export function currentHomeQuery(): HomeQuery {
  const params = new URLSearchParams(window.location.search);
  return {
    category: params.get('category') ?? undefined,
    month: params.get('month') ?? undefined,
    day: params.get('day') ?? undefined,
  };
}
