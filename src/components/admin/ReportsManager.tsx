import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { fetchReports, fetchReport, deleteReport } from '../../lib/admin';
import {
  REPORT_TEMPLATES,
  type ReportListItem,
  type ReportDetail,
  type ReportPage,
  type ReportSource,
} from '../../lib/reports';
import { INPUT_LIMITS } from '../../lib/types';
import ReportMarkdown from '../react/ReportMarkdown';
import { CALENDAR_TIME_ZONE } from '../../lib/calendar';

type View =
  | { kind: 'list' }
  | { kind: 'new' }
  | {
      kind: 'generating';
      topic: string;
      content: string;
      sources: ReportSource[];
    }
  | { kind: 'report'; report: ReportDetail };

/** `initial` is the first page the `/admin/reports` page read on the server
 * (#747): the list starts loaded and skips its mount fetch, and a generate or
 * delete still refreshes it through the GET. Without it the list loads on
 * mount. */
export default function ReportsManager({
  initial,
}: { initial?: ReportPage } = {}) {
  const [view, setView] = useState<View>({ kind: 'list' });
  const [items, setItems] = useState<ReportListItem[]>(initial?.items ?? []);
  const [nextCursor, setNextCursor] = useState<string | null>(
    initial?.nextCursor ?? null,
  );
  // Read once: whether the first page came from the server never changes.
  const [preloaded] = useState(initial !== undefined);
  const [loading, setLoading] = useState(!preloaded);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [topicInput, setTopicInput] = useState('');

  // `isStale` lets a caller discard a response it no longer wants; the mount
  // effect passes one, the generate/delete callers are driven by a live
  // interaction and pass nothing. useCallback so the effect can declare
  // `refresh` as a dependency without re-running on every render.
  const refresh = useCallback(async (isStale: () => boolean = () => false) => {
    setLoading(true);
    try {
      const next = await fetchReports();
      if (isStale()) return;
      setItems(next.items);
      setNextCursor(next.nextCursor);
      setError('');
    } catch {
      if (isStale()) return;
      setError('Could not load reports.');
    } finally {
      if (!isStale()) setLoading(false);
    }
  }, []);

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await fetchReports(nextCursor);
      setItems((current) => [...current, ...next.items]);
      setNextCursor(next.nextCursor);
      setError('');
    } catch {
      setError('Could not load more reports.');
    } finally {
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    // React's documented mount-fetch shape: the load is started from a
    // function declared inside the effect and guarded by `ignore`, which the
    // cleanup flips so a late response can't write state.
    if (preloaded) return;
    let ignore = false;
    async function loadOnMount() {
      await refresh(() => ignore);
    }
    void loadOnMount();
    return () => {
      ignore = true;
    };
  }, [refresh, preloaded]);

  async function generate(body: { template: string } | { topic: string }) {
    const topic =
      'template' in body
        ? (REPORT_TEMPLATES.find((t) => t.key === body.template)?.label ?? '')
        : body.topic;
    setError('');
    setView({ kind: 'generating', topic, content: '', sources: [] });
    try {
      const res = await fetch('/api/admin/reports', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok || !res.body) {
        setError(
          (await res.text().catch(() => '')) || 'Report generation failed.',
        );
        setView({ kind: 'new' });
        return;
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = '';
      let content = '';
      let sources: ReportSource[] = [];
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        const frames = buf.split('\n\n');
        buf = frames.pop() ?? '';
        for (const frame of frames) {
          const evLine = frame.match(/^event: (.+)$/m);
          const dataLine = frame.match(/^data: (.+)$/m);
          if (!evLine || !dataLine) continue;
          const data = JSON.parse(dataLine[1]);
          if (evLine[1] === 'sources') {
            sources = data as ReportSource[];
            setView({ kind: 'generating', topic, content, sources });
          } else if (evLine[1] === 'token') {
            content += (data as { text: string }).text;
            setView({ kind: 'generating', topic, content, sources });
          } else if (evLine[1] === 'error') {
            setError((data as { message: string }).message);
            setView({ kind: 'new' });
            return;
          } else if (evLine[1] === 'done') {
            const { id, createdAt } = data as {
              id: string;
              createdAt: string;
            };
            setView({
              kind: 'report',
              report: {
                id,
                topic,
                templateKey: 'template' in body ? body.template : null,
                createdAt,
                createdBy: '',
                contentMd: content,
                sources,
              },
            });
            void refresh();
            return;
          }
        }
      }
      setError('The report stream ended unexpectedly.');
      setView({ kind: 'new' });
    } catch {
      setError('Network error. Please try again.');
      setView({ kind: 'new' });
    }
  }

  async function onDelete(id: string, topic: string) {
    if (!confirm(`Delete "${topic}"? This cannot be undone.`)) return;
    try {
      await deleteReport(id);
      setView({ kind: 'list' });
      void refresh();
    } catch {
      setError('Delete failed.');
    }
  }

  async function openReport(id: string) {
    try {
      setView({ kind: 'report', report: await fetchReport(id) });
    } catch {
      setError('Could not load that report.');
    }
  }

  function onFreeform(e: FormEvent) {
    e.preventDefault();
    const topic = topicInput.trim();
    if (!topic) return;
    setTopicInput('');
    void generate({ topic });
  }

  const disclaimer = (
    <p className="notice">
      AI-generated from your documents — verify important details against the
      cited sources before acting. Reports are point-in-time snapshots;
      regenerate after new document uploads for current results.
    </p>
  );

  return (
    <section className="reports">
      <header>
        <p className="eyebrow">Board tools</p>
        <h1 className="page-title">Reports</h1>
        {view.kind === 'list' && (
          <button
            className="btn"
            type="button"
            onClick={() => setView({ kind: 'new' })}
          >
            New report
          </button>
        )}
        {view.kind !== 'list' && view.kind !== 'generating' && (
          <button
            className="btn btn--outline"
            type="button"
            onClick={() => setView({ kind: 'list' })}
          >
            Back to reports
          </button>
        )}
        {disclaimer}
      </header>

      {error && <div className="form-message form-message--error">{error}</div>}

      {view.kind === 'list' && (
        <div className="reports__list">
          {loading ? (
            <p className="loading">Loading…</p>
          ) : items.length === 0 ? (
            <p>No reports yet. Generate one with “New report”.</p>
          ) : (
            <>
              <ul className="reports__history">
                {items.map((r) => (
                  <li key={r.id} className="reports__row">
                    <button
                      type="button"
                      className="reports__topic-btn"
                      aria-label={`Open report: ${r.topic}`}
                      onClick={() => void openReport(r.id)}
                    >
                      {r.topic}
                    </button>
                    <div className="reports__row-actions">
                      <span className="reports__row-date">
                        {/* The Association Day's date, so the server's
                            first view (#747) and the browser's hydration
                            render the same text. */}
                        {new Date(r.createdAt).toLocaleDateString('en-US', {
                          timeZone: CALENDAR_TIME_ZONE,
                        })}
                      </span>
                      <button
                        type="button"
                        className="btn btn--outline btn--small"
                        aria-label={`Delete report: ${r.topic}`}
                        onClick={() => void onDelete(r.id, r.topic)}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              {nextCursor && (
                <button
                  type="button"
                  className="btn btn--outline"
                  disabled={loadingMore}
                  onClick={() => void loadMore()}
                >
                  {loadingMore ? 'Loading…' : 'Load more'}
                </button>
              )}
            </>
          )}
        </div>
      )}

      {view.kind === 'new' && (
        <div className="reports__new">
          <h2>Pick a topic</h2>
          <div className="reports__templates">
            {REPORT_TEMPLATES.map((t) => (
              <button
                key={t.key}
                type="button"
                className="reports__template-card"
                onClick={() => void generate({ template: t.key })}
              >
                <span className="reports__template-label">{t.label}</span>
                <span className="reports__template-desc">{t.description}</span>
              </button>
            ))}
          </div>
          <form className="reports__form" onSubmit={onFreeform}>
            <input
              type="text"
              value={topicInput}
              maxLength={INPUT_LIMITS.reportTopic}
              placeholder="Or enter your own topic…"
              onChange={(e) => setTopicInput(e.target.value)}
            />
            <button className="btn" type="submit">
              Generate
            </button>
          </form>
        </div>
      )}

      {view.kind === 'generating' && (
        <div className="reports__report">
          <h2>{view.topic}</h2>
          <p className="loading">Generating…</p>
          <ReportMarkdown text={view.content} />
        </div>
      )}

      {view.kind === 'report' && (
        <div className="reports__report">
          <h2>{view.report.topic}</h2>
          <p className="reports__report-meta">
            Generated {new Date(view.report.createdAt).toLocaleString()}
            <button
              type="button"
              className="btn btn--outline btn--small"
              onClick={() => void onDelete(view.report.id, view.report.topic)}
            >
              Delete
            </button>
          </p>
          <ReportMarkdown text={view.report.contentMd} />
          {view.report.sources.length > 0 && (
            <ul className="reports__sources">
              {view.report.sources.map((s) => (
                <li key={s.id}>
                  <a
                    href={`/api/files/${s.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {s.title}
                  </a>
                  <span className="reports__cat"> · {s.category}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {view.kind === 'generating' && view.sources.length > 0 && (
        <ul className="reports__sources">
          {view.sources.map((s) => (
            <li key={s.id}>{s.title}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
