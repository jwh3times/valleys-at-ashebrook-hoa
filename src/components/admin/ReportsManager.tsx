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
import Alert from '../ui/Alert';
import QueueSection from './QueueSection';
import QueueDialog from './QueueDialog';
import { associationMoment, associationShortDate } from '../../lib/format';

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
  // The report whose Delete dialog is open (#880), and whether a delete
  // is on its way to the server.
  const [pendingDelete, setPendingDelete] = useState<{
    id: string;
    topic: string;
  } | null>(null);
  const [deleteInFlight, setDeleteInFlight] = useState(false);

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

  // Confirmed in the dialog: it closes at once, as Tenancy Requests' do,
  // and the Delete buttons stay disabled until the server answers.
  async function confirmDelete() {
    const report = pendingDelete;
    if (!report) return;
    setPendingDelete(null);
    setDeleteInFlight(true);
    try {
      await deleteReport(report.id);
      setView({ kind: 'list' });
      void refresh();
    } catch {
      setError('Delete failed.');
    } finally {
      setDeleteInFlight(false);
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

  return (
    <div className="admin-queue">
      <div className="admin-queue__head">
        <div>
          <p className="admin-page__eyebrow">Tools</p>
          <h1 className="admin-page__title">Reports</h1>
        </div>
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
            className="btn btn--secondary"
            type="button"
            onClick={() => setView({ kind: 'list' })}
          >
            Back to reports
          </button>
        )}
      </div>
      <p className="admin-queue__notice">
        AI-generated from your documents — verify important details against the
        cited sources before acting. Reports are point-in-time snapshots;
        regenerate after new document uploads for current results.
      </p>

      {error && <Alert tone="danger">{error}</Alert>}

      {pendingDelete && (
        <QueueDialog
          title={`Delete report: ${pendingDelete.topic}`}
          confirmLabel="Delete"
          confirmName={`Delete report: ${pendingDelete.topic}`}
          danger
          busy={deleteInFlight}
          onConfirm={() => void confirmDelete()}
          onCancel={() => setPendingDelete(null)}
        >
          <p>
            The saved report is removed for every board member. This cannot be
            undone.
          </p>
        </QueueDialog>
      )}

      {view.kind === 'list' && (
        <QueueSection id="reports-saved" title="Saved reports">
          {loading ? (
            <p className="admin-queue__empty">Loading…</p>
          ) : items.length === 0 ? (
            <p className="admin-queue__empty">
              No reports yet. Generate one with “New report”.
            </p>
          ) : (
            <>
              <ul className="admin-queue__list">
                {items.map((r) => (
                  <li key={r.id} className="admin-queue__row">
                    <div className="admin-queue__row-main">
                      <button
                        type="button"
                        className="admin-queue__open"
                        aria-label={`Open report: ${r.topic}`}
                        onClick={() => void openReport(r.id)}
                      >
                        {r.topic}
                      </button>
                    </div>
                    <span className="admin-queue__row-date">
                      {associationShortDate(r.createdAt)}
                    </span>
                    <div className="admin-queue__actions">
                      <button
                        type="button"
                        className="btn btn--small btn--quiet btn--danger-text"
                        aria-label={`Delete report: ${r.topic}`}
                        disabled={deleteInFlight}
                        onClick={() =>
                          setPendingDelete({ id: r.id, topic: r.topic })
                        }
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              {nextCursor && (
                <div>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    disabled={loadingMore}
                    onClick={() => void loadMore()}
                  >
                    {loadingMore ? 'Loading…' : 'Load more'}
                  </button>
                </div>
              )}
            </>
          )}
        </QueueSection>
      )}

      {view.kind === 'new' && (
        <QueueSection id="reports-topic" title="Pick a topic">
          <ul className="admin-queue__templates">
            {REPORT_TEMPLATES.map((t) => (
              <li key={t.key}>
                <button
                  type="button"
                  className="admin-queue__template"
                  onClick={() => void generate({ template: t.key })}
                >
                  <span className="admin-queue__template-label">{t.label}</span>
                  <span className="admin-queue__template-desc">
                    {t.description}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <form className="admin-queue__form" onSubmit={onFreeform}>
            <div className="admin-queue__inline">
              <div className="field">
                <label htmlFor="report-topic">Your own topic</label>
                <input
                  id="report-topic"
                  type="text"
                  value={topicInput}
                  maxLength={INPUT_LIMITS.reportTopic}
                  placeholder="Or enter your own topic…"
                  onChange={(e) => setTopicInput(e.target.value)}
                />
              </div>
              <button className="btn" type="submit">
                Generate
              </button>
            </div>
          </form>
        </QueueSection>
      )}

      {view.kind === 'generating' && (
        <article className="admin-queue__report" aria-busy="true">
          <h2 className="admin-queue__heading">{view.topic}</h2>
          <p className="admin-queue__meta" role="status">
            Generating…
          </p>
          <ReportMarkdown text={view.content} />
          {view.sources.length > 0 && (
            <ul className="admin-queue__sources">
              {view.sources.map((s) => (
                <li key={s.id}>{s.title}</li>
              ))}
            </ul>
          )}
        </article>
      )}

      {view.kind === 'report' && (
        <article className="admin-queue__report">
          <h2 className="admin-queue__heading">{view.report.topic}</h2>
          <div className="admin-queue__meta">
            <span>Generated {associationMoment(view.report.createdAt)}</span>
            <button
              type="button"
              className="btn btn--small btn--quiet btn--danger-text"
              aria-label={`Delete report: ${view.report.topic}`}
              disabled={deleteInFlight}
              onClick={() =>
                setPendingDelete({
                  id: view.report.id,
                  topic: view.report.topic,
                })
              }
            >
              Delete
            </button>
          </div>
          <ReportMarkdown text={view.report.contentMd} />
          {view.report.sources.length > 0 && (
            <ul className="admin-queue__sources">
              {view.report.sources.map((s) => (
                <li key={s.id}>
                  <a
                    href={`/api/files/${s.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {s.title}
                  </a>
                  <span className="admin-queue__row-sub"> · {s.category}</span>
                </li>
              ))}
            </ul>
          )}
        </article>
      )}
    </div>
  );
}
