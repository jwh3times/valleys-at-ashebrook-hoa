// PROTOTYPE (#665). Library variant D, "React island" (client:load): the whole library is one
// component. The server renders it from the URL's state with real <a href> links and a GET form,
// so JS off behaves like variant A. Hydrated, it filters, sorts, searches live and previews in
// React state from the docs it was given as props (no mount fetch), and mirrors state into the
// URL with history.replaceState.
import { useEffect, useState } from 'react';
import { DOCUMENT_CATEGORIES } from '../../lib/types';
import { filterDocs, fmtDate, type LibDoc, type LibState } from './model';

interface Props {
  docs: LibDoc[];
  initial: LibState;
  path: string;
  showTier: boolean;
  sample: boolean;
  renderedAt: string;
}

const vis = (v: string) => (v === 'public' ? 'Everyone' : v === 'homeowner' ? 'Homeowners' : 'Board');

function href(path: string, s: LibState, hash = '') {
  const p = new URLSearchParams({ variant: 'D' });
  if (s.q) p.set('q', s.q);
  if (s.cat) p.set('cat', s.cat);
  if (s.tier) p.set('tier', s.tier);
  if (s.sort !== 'new') p.set('sort', s.sort);
  if (s.doc) p.set('doc', s.doc);
  return `${path}?${p}${hash}`;
}

export default function LibraryIsland(p: Props) {
  const [s, setS] = useState<LibState>(p.initial);
  const [log, setLog] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const { list, counts } = filterDocs(p.docs, s);
  const sel = p.docs.find((d) => d.id === s.doc) ?? null;
  const cats = ['', ...DOCUMENT_CATEGORIES.filter((c) => p.docs.some((d) => d.category === c))];

  const set = (e: React.SyntheticEvent | null, next: Partial<LibState>, why: string) => {
    e?.preventDefault();
    const n = { ...s, ...next };
    setS(n);
    history.replaceState(null, '', href(p.path, n));
    setLog((l) => [...l, `${new Date().toISOString().slice(11, 23)} React ${why} (no request)`]);
  };

  return (
    <div className="p665 lib">
      <form className="search665" role="search" method="get" action={p.path} onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="libd-q" className="sr">Search documents</label>
        <input id="libd-q" type="search" name="q" value={s.q} placeholder="Search by title or topic" autoComplete="off" onChange={(e) => set(null, { q: e.target.value, doc: null }, `live search "${e.target.value}"`)} />
        <input type="hidden" name="variant" value="D" />
        {s.cat && <input type="hidden" name="cat" value={s.cat} />}
        {s.tier && <input type="hidden" name="tier" value={s.tier} />}
        {s.sort !== 'new' && <input type="hidden" name="sort" value={s.sort} />}
        {!hydrated && <button className="btn665" type="submit">Search</button>}
      </form>

      <nav className="cats" aria-label="Categories">
        {cats.map((c) => (
          <a key={c} href={href(p.path, { ...s, cat: c, doc: null })} aria-current={s.cat === c ? 'true' : undefined} onClick={(e) => set(e, { cat: c, doc: null }, `cat="${c}"`)}>
            {c || 'All documents'}
            <span className="n">{counts[c] ?? 0}</span>
          </a>
        ))}
      </nav>

      <main style={{ minWidth: 0 }}>
        <div className="toolbar">
          <p aria-live="polite" style={{ margin: 0 }}>
            <strong>{list.length === 1 ? '1 document' : `${list.length} documents`}</strong> in {s.cat || 'the whole library'}
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {p.showTier && (
              <nav className="seg" aria-label="Who can see it">
                {(
                  [['', 'All'], ['public', 'Public'], ['homeowner', 'Homeowners']] as const
                ).map(([v, l]) => (
                  <a key={v} href={href(p.path, { ...s, tier: v, doc: null })} aria-current={s.tier === v ? 'true' : undefined} onClick={(e) => set(e, { tier: v, doc: null }, `tier="${v}"`)}>{l}</a>
                ))}
              </nav>
            )}
            <nav className="seg" aria-label="Sort">
              {(
                [['new', 'Newest'], ['az', 'A–Z']] as const
              ).map(([v, l]) => (
                <a key={v} href={href(p.path, { ...s, sort: v })} aria-current={s.sort === v ? 'true' : undefined} onClick={(e) => set(e, { sort: v }, `sort=${v}`)}>{l}</a>
              ))}
            </nav>
          </div>
        </div>
        <ul className="rows">
          {list.map((d) => (
            <li key={d.id} id={`rowd-${d.id}`} style={{ scrollMarginTop: 100 }}>
              <a className="row" href={href(p.path, { ...s, doc: d.id }, `#rowd-${d.id}`)} aria-current={sel?.id === d.id ? 'true' : undefined} onClick={(e) => set(e, { doc: d.id }, `preview ${d.id}`)}>
                <span className="badge" aria-hidden="true">PDF</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <strong>{d.title}</strong>
                  <small>
                    {d.category} · {fmtDate(d.updatedAt)}
                    {d.visibility !== 'public' && <span className="chip">{vis(d.visibility)}</span>}
                  </small>
                </span>
              </a>
              {sel?.id === d.id && (
                <div className="inline-preview">
                  <a className="btn665" href={`/api/files/${d.id}`}>Open</a>
                </div>
              )}
            </li>
          ))}
        </ul>
        {list.length === 0 && (
          <div className="empty">
            <p><strong>No documents match</strong></p>
            <a className="btn665" href={href(p.path, { ...s, q: '', cat: '', tier: '', doc: null })} onClick={(e) => set(e, { q: '', cat: '', tier: '', doc: null }, 'clear filters')}>Clear filters</a>
          </div>
        )}
      </main>

      <aside className="card pane" id="preview" aria-label="Document preview" aria-live="polite" data-p665-pane>
        {sel ? (
          <>
            <span className="chip" style={{ margin: 0 }}>{sel.category}</span>
            <h2>{sel.title}</h2>
            <dl>
              <dt>Updated</dt>
              <dd>{fmtDate(sel.updatedAt)}</dd>
              <dt>Format</dt>
              <dd>PDF</dd>
              <dt>Visible to</dt>
              <dd>{vis(sel.visibility)}</dd>
            </dl>
            <div className="acts">
              <a className="btn665" href={`/api/files/${sel.id}`}>Open</a>
              <a className="btn665 ghost" href={`/api/files/${sel.id}`} download>Download</a>
            </div>
          </>
        ) : (
          <p className="none">Pick a document to see its details.</p>
        )}
      </aside>

      <div className="state" style={{ gridColumn: '1/-1' }}>
        <b>server rendered</b> {p.renderedAt} · {hydrated ? 'hydrated' : 'not hydrated'} · {list.length}/{p.docs.length} rows{p.sample ? ' · SAMPLE DOCS (local D1 has none)' : ''}
        {log.map((l) => `\n${l}`)}
      </div>
    </div>
  );
}
