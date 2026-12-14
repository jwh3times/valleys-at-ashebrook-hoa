import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import {
  isSearchable,
  jumpEndpoint,
  normalizeSearchQuery,
  searchEndpoint,
  searchHref,
  type SearchResult,
} from '../../lib/search';
import { isPlainClick } from '../ListFilters';

// Site Search's field (#735, spec #715), on the home hero and `/search`. The
// server renders a plain `<form action="/search" method="get">`, so search
// works with JavaScript off. Once hydrated, the field becomes the APG
// combobox with a listbox popup: from 2 characters, about 200 ms after the
// last keystroke, it shows up to 6 suggestions from the endpoint the page
// shares (`runSiteSearch`), the arrow keys choose one, Enter opens it,
// Escape closes the list, and a polite live region says how many there are.
// The Popular chips are links to `/search?q=<word>`; here they fill the field.
//
// With `jump`, the same field is admin jump search (#746), in the admin top
// bar: a GET form to `/admin/jump`, suggesting up to 8 from the board-only
// `/api/admin/jump`, with no Popular chips.

/** What a suggestion shows: the endpoint's result, less the page-only parts. */
export type Suggestion = Pick<
  SearchResult,
  'kind' | 'title' | 'href' | 'chips'
>;

/** How long typing must pause before the field asks. */
const SUGGEST_DELAY_MS = 200;

/** What differs between Site Search and admin jump search. */
interface SearchMode {
  /** The no-JavaScript page the form submits to. */
  action: string;
  /** The endpoint the suggestions read. */
  endpoint: (q: string) => string;
  /** The most suggestions shown. */
  max: number;
  label: string;
  placeholder: string;
  /** Whether "nothing matches" points to the document library. */
  libraryHint: boolean;
}

const SITE_SEARCH: SearchMode = {
  action: '/search',
  endpoint: searchEndpoint,
  max: 6,
  label: 'Search the site',
  placeholder: 'Try “fence”, “covenants” or “minutes”',
  libraryHint: true,
};

const JUMP_LABEL = 'Jump to a section or record';

const JUMP_SEARCH: SearchMode = {
  action: '/admin/jump',
  endpoint: jumpEndpoint,
  // One section, record or Lot per row, so a few more fit.
  max: 8,
  label: JUMP_LABEL,
  placeholder: JUMP_LABEL,
  libraryHint: false,
};

const subscribeNever = () => () => {};

/**
 * True once the island runs in the browser. The server and the hydrating
 * render say false, so the server's plain search field is what hydrates,
 * and the combobox's ARIA arrives with the behaviour that backs it.
 */
function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
}

function countLine(query: string, n: number): string {
  if (n === 0) return `No results for “${query}”`;
  return `${n} ${n === 1 ? 'result' : 'results'} for “${query}”`;
}

interface Answer {
  query: string;
  results: Suggestion[];
}

export default function SiteSearch({
  id,
  query = '',
  popular = [],
  signedOut = false,
  button = false,
  jump = false,
  className,
}: {
  /** The field's id; the listbox and options are named after it. */
  id: string;
  /** The query the page was rendered for. */
  query?: string;
  /** The Popular chips; none hides the line. */
  popular?: string[];
  /** Whether to add the sign-in hint to "Nothing matches". */
  signedOut?: boolean;
  /** Whether the form has a visible Search button. */
  button?: boolean;
  /** Admin jump search (#746) in place of Site Search. */
  jump?: boolean;
  className?: string;
}) {
  const mode = jump ? JUMP_SEARCH : SITE_SEARCH;
  const hydrated = useHydrated();
  // The field is uncontrolled: what was typed before the island hydrated
  // stays, and a Popular chip writes its word into the field itself.
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inflight = useRef<AbortController | null>(null);
  // Bumped by every new search, so an older answer arriving late is dropped.
  const latest = useRef(0);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      inflight.current?.abort();
    },
    [],
  );

  const listId = `${id}-suggestions`;
  const optionId = (i: number) => `${id}-suggestion-${i}`;
  const results = answer?.results ?? [];
  const expanded = open && results.length > 0;
  const nothing = open && answer !== null && results.length === 0;

  async function suggest(q: string) {
    const mine = ++latest.current;
    inflight.current?.abort();
    const controller = new AbortController();
    inflight.current = controller;
    let found: Suggestion[] | null = null;
    try {
      const res = await fetch(mode.endpoint(q), {
        signal: controller.signal,
        headers: { accept: 'application/json' },
      });
      if (res.ok) {
        const body = (await res.json()) as { results?: unknown };
        if (Array.isArray(body.results))
          found = (body.results as Suggestion[]).slice(0, mode.max);
      }
    } catch {
      // Offline, aborted or unreadable: the form still submits to /search.
    }
    if (mine !== latest.current) return;
    if (found === null) {
      // Refused (the rate limit) or failed: show nothing rather than a
      // "Nothing matches" that would not be true.
      setAnswer(null);
      setOpen(false);
    } else {
      setAnswer({ query: q, results: found });
      setOpen(true);
    }
    setActive(-1);
  }

  /** Ask for suggestions once typing pauses, or clear them for a short query. */
  function schedule(raw: string) {
    clearTimeout(timer.current);
    // The query exactly as the server will search it.
    const q = normalizeSearchQuery(raw);
    if (!isSearchable(q)) {
      latest.current++;
      inflight.current?.abort();
      setAnswer(null);
      setOpen(false);
      setActive(-1);
      return;
    }
    timer.current = setTimeout(() => void suggest(q), SUGGEST_DELAY_MS);
  }

  function close() {
    setOpen(false);
    setActive(-1);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const n = results.length;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        if (n === 0) return;
        event.preventDefault();
        const down = event.key === 'ArrowDown';
        if (!open) {
          setOpen(true);
          setActive(down ? 0 : n - 1);
        } else if (down) {
          setActive((active + 1) % n);
        } else {
          setActive(active <= 0 ? n - 1 : active - 1);
        }
        return;
      }
      case 'Enter':
        // With nothing chosen, Enter is the form's: it opens /search.
        if (!expanded || active < 0) return;
        event.preventDefault();
        document.getElementById(optionId(active))?.click();
        return;
      case 'Escape':
        if (!expanded && !nothing) return;
        event.preventDefault();
        close();
        return;
    }
  }

  function pick(word: string, event: MouseEvent<HTMLAnchorElement>) {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    const input = inputRef.current;
    if (!input) return;
    input.value = word;
    input.focus();
    setActive(-1);
    schedule(word);
  }

  const combobox = hydrated
    ? {
        role: 'combobox',
        'aria-autocomplete': 'list' as const,
        'aria-expanded': expanded,
        'aria-controls': listId,
        'aria-activedescendant':
          expanded && active >= 0 ? optionId(active) : undefined,
      }
    : {};

  return (
    <div className={['site-search', className].filter(Boolean).join(' ')}>
      <div className="site-search__box">
        <form
          role="search"
          action={mode.action}
          method="get"
          className="library-search site-search__form"
        >
          <label htmlFor={id} className="sr-only">
            {mode.label}
          </label>
          <svg
            className="library-search__icon"
            width="20"
            height="20"
            viewBox="0 0 20 20"
            aria-hidden="true"
          >
            <circle
              cx="9"
              cy="9"
              r="6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <path
              d="m14 14 4 4"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          <input
            ref={inputRef}
            id={id}
            className="library-search__input"
            type="search"
            name="q"
            defaultValue={query}
            autoComplete="off"
            placeholder={mode.placeholder}
            {...combobox}
            onChange={(event) => {
              setActive(-1);
              schedule(event.target.value);
            }}
            onKeyDown={onKeyDown}
            onBlur={(event) => {
              // Focus moving into the list (the library link under "Nothing
              // matches") keeps it open long enough for the click to land.
              if (!popupRef.current?.contains(event.relatedTarget as Node))
                close();
            }}
          />
          {button && (
            <button type="submit" className="site-search__submit">
              Search
            </button>
          )}
        </form>
        {hydrated && (
          <div
            ref={popupRef}
            className="site-search__popup"
            hidden={!expanded && !nothing}
          >
            {/* A press on a suggestion keeps the field focused, as the
                pattern has it; the click still opens the link. */}
            <div
              role="listbox"
              id={listId}
              aria-label="Suggestions"
              className="site-search__list"
              tabIndex={-1}
              hidden={!expanded}
              onMouseDown={(event) => event.preventDefault()}
            >
              {results.map((r, i) => (
                <a
                  key={r.href}
                  id={optionId(i)}
                  role="option"
                  aria-selected={i === active}
                  tabIndex={-1}
                  href={r.href}
                  className="site-search__option"
                >
                  <span className="site-search__title">{r.title}</span>
                  {r.chips[0] && (
                    <span className="badge site-search__kind">
                      {r.chips[0]}
                    </span>
                  )}
                </a>
              ))}
            </div>
            {nothing && answer && (
              <p className="site-search__nothing">
                Nothing matches “{answer.query}”.
                {mode.libraryHint && (
                  <>
                    {' '}
                    Try a broader word, or{' '}
                    <a href="/documents">browse the document library</a>.
                    {signedOut && ' Homeowners can sign in to find more.'}
                  </>
                )}
              </p>
            )}
          </div>
        )}
        <p role="status" className="sr-only">
          {answer ? countLine(answer.query, results.length) : ''}
        </p>
      </div>
      {popular.length > 0 && (
        <p className="site-search__popular">
          <span>Popular:</span>
          {popular.map((word) => (
            <a
              key={word}
              className="site-search__chip"
              href={searchHref(word)}
              onClick={(event) => pick(word, event)}
            >
              {word}
            </a>
          ))}
        </p>
      )}
    </div>
  );
}
