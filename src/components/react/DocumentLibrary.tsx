import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
} from 'react';
import EmptyState from '../ui/EmptyState';
import TierBadge from '../ui/TierBadge';
import {
  ListFilterSheet,
  ListToolbar,
  isPlainClick,
  type ListFilterGroup,
} from '../ListFilters';
import { documentFileType } from '../../lib/document-types';
import {
  LIBRARY_DEFAULT,
  LIBRARY_SEARCH_ID,
  audienceLabel,
  documentCount,
  documentDateLabel,
  libraryHref,
  libraryRowId,
  libraryStateFrom,
  libraryView,
  type LibraryDocument,
  type LibraryState,
} from '../../lib/library';

// The document library (#733), as the Documents and PhoneDocuments artboards
// draw it. A `client:load` island over the documents the reader may see, read
// on the server and passed as props: no fetch, and nothing above the reader's
// tier ever reaches the browser.
//
// Every state is a URL the server renders (`libraryHref`): the band's search
// box is a GET form, the category and sort are links, and a row links to
// `?doc=<id>#row-<id>`, whose preview shows in the side pane on a wide screen
// and under the row on a narrow one. With JavaScript the same links act in
// place, the URL is kept equal to what the server would render, and on a
// phone the preview opens full screen.
//
// The search box lives in the page band, outside the island (ListLayout's
// `search` slot). The island listens to it by id and keeps its value in step.

/** Why the reader sees no more than this, when signing in or verifying would show more. */
export type LibraryNotice = 'sign-in' | 'verify';

const NOTICES: Record<
  LibraryNotice,
  { text: string; link: string; href: string }
> = {
  'sign-in': {
    text: 'Homeowners can sign in to see more, including budgets, financial reports and contracts.',
    link: 'Sign in',
    href: '/login',
  },
  verify: {
    text: 'Verify your account to see homeowner documents.',
    link: 'Verify your property',
    href: '/verify-property',
  },
};

/** Below this width the preview opens full screen (the phone artboard). */
const PHONE = '(max-width: 899px)';

function subscribeToPhone(onChange: () => void): () => void {
  const query = window.matchMedia?.(PHONE);
  query?.addEventListener?.('change', onChange);
  return () => query?.removeEventListener?.('change', onChange);
}

/**
 * Whether the screen is phone-sized. The server can't know, so it and the
 * hydrating render say no, and React re-renders with the browser's answer:
 * a preview link opened on a phone then shows full screen.
 */
function useIsPhone(): boolean {
  return useSyncExternalStore(
    subscribeToPhone,
    () => window.matchMedia?.(PHONE).matches ?? false,
    () => false,
  );
}

/**
 * Close the preview dialog. An engine without `close()` (an old browser,
 * jsdom) drops the attribute and reports the close itself, so the one
 * `close` listener runs either way.
 */
function closeDialog(el: HTMLDialogElement) {
  if (typeof el.close === 'function') {
    el.close();
  } else {
    el.removeAttribute('open');
    el.dispatchEvent(new Event('close'));
  }
}

function Chevron() {
  return (
    <svg
      className="library__row-chevron"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

/** A document's details and its Open and Download links. */
function Preview({
  doc,
  headingId,
}: {
  doc: LibraryDocument;
  headingId: string;
}) {
  const type = documentFileType(doc.contentType);
  const file = `/api/files/${doc.id}`;
  return (
    <div className="library__preview">
      <span className="badge category-badge">{doc.category}</span>
      <h2 id={headingId} className="library__preview-title">
        {doc.title}
      </h2>
      {doc.description && (
        <p className="library__preview-description">{doc.description}</p>
      )}
      <dl className="library__facts">
        <dt>Date</dt>
        <dd>{documentDateLabel(doc)}</dd>
        <dt>Format</dt>
        <dd>{type.label}</dd>
        <dt>Visible to</dt>
        <dd>{audienceLabel(doc)}</dd>
      </dl>
      <div className="library__actions">
        {type.canOpen && (
          <a
            className="btn"
            href={file}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open: ${doc.title}`}
          >
            Open
          </a>
        )}
        <a
          className="btn btn--outline"
          href={file}
          download
          aria-label={`Download: ${doc.title}`}
        >
          Download
        </a>
      </div>
    </div>
  );
}

export default function DocumentLibrary({
  docs,
  initial,
  notice,
}: {
  /** Every document the reader may see, already filtered on the server. */
  docs: LibraryDocument[];
  /** The state the server rendered, from the URL. */
  initial: LibraryState;
  notice: LibraryNotice | null;
}) {
  const [state, setState] = useState<LibraryState>(initial);
  const isPhone = useIsPhone();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const view = libraryView(docs, state);
  const selected = state.doc
    ? (docs.find((d) => d.id === state.doc) ?? null)
    : null;
  // On a phone the chosen document's preview is the full-screen dialog.
  const fullScreen = isPhone && selected !== null;

  // Keep the URL what the server would render, and the band's search box
  // showing the word box (a Clear filters link empties it).
  useEffect(() => {
    const href = libraryHref(state);
    if (`${location.pathname}${location.search}${location.hash}` !== href)
      history.replaceState(history.state, '', href);
    const input = document.getElementById(LIBRARY_SEARCH_ID);
    if (input instanceof HTMLInputElement && input.value.trim() !== state.q)
      input.value = state.q;
  }, [state]);

  // The search box filters as it is typed in, and its form no longer reloads.
  useEffect(() => {
    const input = document.getElementById(LIBRARY_SEARCH_ID);
    if (!(input instanceof HTMLInputElement)) return;
    const form = input.form;
    function onInput() {
      const q = (input as HTMLInputElement).value.trim();
      setState((s) => (s.q === q ? s : { ...s, q }));
    }
    function onSubmit(event: Event) {
      event.preventDefault();
    }
    input.addEventListener('input', onInput);
    form?.addEventListener('submit', onSubmit);
    return () => {
      input.removeEventListener('input', onInput);
      form?.removeEventListener('submit', onSubmit);
    };
  }, []);

  // The phone preview is a native modal dialog: the browser traps focus,
  // closes it on Escape, and returns focus to the row that opened it.
  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (fullScreen && !el.hasAttribute('open')) {
      if (typeof el.showModal === 'function') el.showModal();
      else el.setAttribute('open', '');
    } else if (!fullScreen && el.hasAttribute('open')) {
      closeDialog(el);
    }
  }, [fullScreen]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    function onClose() {
      setState((s) => ({ ...s, doc: null }));
    }
    el.addEventListener('close', onClose);
    return () => el.removeEventListener('close', onClose);
  }, []);

  /** Take a library link's click in place: the state is the one it names. */
  const navigate = useCallback(
    (href: string, event: MouseEvent<HTMLAnchorElement>) => {
      if (!isPlainClick(event)) return;
      event.preventDefault();
      const url = new URL(href, location.origin);
      setState(libraryStateFrom(url.searchParams, docs));
    },
    [docs],
  );

  function choose(doc: LibraryDocument, event: MouseEvent<HTMLAnchorElement>) {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    setState((s) => ({ ...s, doc: doc.id }));
  }

  const n = view.rows.length;
  const clearHref = libraryHref({ ...LIBRARY_DEFAULT, sort: state.sort });
  const hasDocs = docs.length > 0;

  const sortLinks = (['newest', 'az'] as const).map((sort) => ({
    sort,
    href: libraryHref({ ...state, sort }),
    label: sort === 'newest' ? 'Newest' : 'A–Z',
    current: state.sort === sort,
  }));
  const groups: ListFilterGroup[] = [
    {
      title: 'Sort',
      sheetOnly: true,
      links: sortLinks.map(({ href, label, current }) => ({
        href,
        label,
        current,
      })),
    },
    ...view.groups.map((group, i) => ({
      title: group.title,
      links: [
        ...(i === 0
          ? [
              {
                href: libraryHref({ ...state, category: null, doc: null }),
                label: 'All documents',
                current: state.category === null,
                count: view.total,
              },
            ]
          : []),
        ...group.categories.map((category) => ({
          href: libraryHref({ ...state, category, doc: null }),
          label: category,
          current: state.category === category,
          count: view.counts.get(category) ?? 0,
        })),
      ],
    })),
  ];
  const active = state.category
    ? {
        label: state.category,
        clearHref: libraryHref({ ...state, category: null, doc: null }),
      }
    : null;

  const noticeCopy = notice ? NOTICES[notice] : null;

  return (
    <div
      className={
        hasDocs
          ? 'list-page__body list-page__body--filters library'
          : 'list-page__body library'
      }
    >
      {hasDocs && (
        <ListFilterSheet
          groups={groups}
          active={active}
          resultsLabel={`Show ${documentCount(n)}`}
          onNavigate={navigate}
        />
      )}
      <div className="list-page__main">
        {hasDocs && (
          <ListToolbar
            hasFilters
            active={active}
            count={documentCount(n)}
            countContext={`in ${state.category ?? 'the whole library'}`}
            onNavigate={navigate}
          >
            <nav aria-label="Sort" className="library__sort">
              {sortLinks.map(({ sort, href, label, current }) => (
                <a
                  key={sort}
                  className="library__sort-link"
                  href={href}
                  aria-current={current ? 'page' : undefined}
                  onClick={(e) => navigate(href, e)}
                >
                  {label}
                </a>
              ))}
            </nav>
          </ListToolbar>
        )}
        {noticeCopy && (
          <p className="library__notice">
            {noticeCopy.text} <a href={noticeCopy.href}>{noticeCopy.link}</a>
          </p>
        )}
        <div className="list-page__card">
          {!hasDocs ? (
            <EmptyState title="No documents have been posted yet.">
              Check back soon.
            </EmptyState>
          ) : n === 0 ? (
            <EmptyState
              title="No documents match"
              action={
                <a
                  className="btn"
                  href={clearHref}
                  onClick={(e) => navigate(clearHref, e)}
                >
                  Clear filters
                </a>
              }
            >
              Try a different word, or clear the filters to see the whole
              library.
            </EmptyState>
          ) : (
            <ul className="library__rows">
              {view.rows.map((doc) => {
                const type = documentFileType(doc.contentType);
                const isSelected = doc.id === state.doc;
                const href = libraryHref({ ...state, doc: doc.id });
                return (
                  <li
                    key={doc.id}
                    id={libraryRowId(doc.id)}
                    className="library__item"
                  >
                    <a
                      className="library__row"
                      href={href}
                      aria-current={isSelected ? 'true' : undefined}
                      onClick={(e) => choose(doc, e)}
                    >
                      <span
                        className={`library__type library__type--${type.tone}`}
                      >
                        {type.badge}
                      </span>
                      <span className="library__row-text">
                        <span className="library__row-title">{doc.title}</span>
                        <span className="library__row-meta">
                          <span>{doc.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="library__row-date">
                            {documentDateLabel(doc)}
                          </span>
                          {doc.visibility !== 'public' && (
                            <TierBadge tier={doc.visibility} />
                          )}
                        </span>
                      </span>
                      <Chevron />
                    </a>
                    {isSelected && !fullScreen && (
                      <div className="library__inline">
                        <Preview doc={doc} headingId="library-inline-title" />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
      {hasDocs && (
        <aside
          className="library__pane"
          aria-label="Document preview"
          aria-live="polite"
        >
          {selected ? (
            <Preview doc={selected} headingId="library-pane-title" />
          ) : (
            <p className="library__pane-empty">
              Pick a document to preview it here.
            </p>
          )}
        </aside>
      )}
      <dialog
        ref={dialogRef}
        className="library__dialog"
        aria-labelledby={fullScreen ? 'library-dialog-title' : undefined}
      >
        {fullScreen && selected && (
          <>
            <div className="library__dialog-top">
              <a
                className="library__dialog-back"
                href={libraryHref({ ...state, doc: null })}
                onClick={(e) => {
                  if (!isPlainClick(e)) return;
                  e.preventDefault();
                  if (dialogRef.current) closeDialog(dialogRef.current);
                }}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m15 6-6 6 6 6" />
                </svg>
                Back to the list
              </a>
            </div>
            <Preview doc={selected} headingId="library-dialog-title" />
          </>
        )}
      </dialog>
    </div>
  );
}
