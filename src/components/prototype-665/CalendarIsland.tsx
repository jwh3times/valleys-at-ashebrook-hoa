// PROTOTYPE (#665). Calendar variant D, "React island" (client:visible):
//   the server renders this component to HTML with the same <a href> links as variant A, so JS off
//   behaves like A. Hydrated, it holds the whole three-month window in props (no mount fetch, so
//   the mount-fetch shape does not apply) and pages and selects in state, writing the URL with
//   history.replaceState so a reload or a shared link lands on the same month and day.
import { useState } from 'react';
import { buildMonth, WEEKDAYS, type CalEvent } from './model';

interface Props {
  today: [number, number, number];
  events: Record<string, CalEvent[]>;
  month: string | null;
  day: string | null;
  base: string; // current URL path + search, for building hrefs identically on server and client
  renderedAt: string;
}

function hrefFor(base: string, set: Record<string, string | null>) {
  const u = new URL(base, 'http://x');
  for (const [k, v] of Object.entries(set)) {
    if (v) u.searchParams.set(k, v);
    else u.searchParams.delete(k);
  }
  return u.pathname + u.search + '#cal';
}

export default function CalendarIsland(p: Props) {
  const today = new Date(p.today[0], p.today[1], p.today[2]);
  const [state, setState] = useState({ month: p.month, day: p.day });
  const [log, setLog] = useState<string[]>([]);
  const mo = buildMonth(today, p.events, state.month, state.day);

  const go = (e: React.MouseEvent<HTMLAnchorElement>, month: string, day: string | null) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    setState({ month, day });
    const href = hrefFor(p.base, { month, day });
    history.replaceState(null, '', href);
    setLog((l) => [...l, `${new Date().toISOString().slice(11, 23)} React state → month=${month} day=${day ?? '—'} (no request)`]);
  };

  return (
    <div className="p665" id="cal">
      <p className="eyebrow665">On the calendar</p>
      <h2 className="h665">Upcoming</h2>
      <div className="card">
        <div className="cal-head">
          <a
            className="cal-nav"
            href={mo.prev ? hrefFor(p.base, { month: mo.prev, day: null }) : undefined}
            aria-disabled={mo.prev ? undefined : 'true'}
            aria-label="Previous month"
            onClick={(e) => mo.prev && go(e, mo.prev, null)}
          >
            ‹
          </a>
          <p id="cald-label" aria-live="polite">
            {mo.label}
          </p>
          <a
            className="cal-nav"
            href={mo.next ? hrefFor(p.base, { month: mo.next, day: null }) : undefined}
            aria-disabled={mo.next ? undefined : 'true'}
            aria-label="Next month"
            onClick={(e) => mo.next && go(e, mo.next, null)}
          >
            ›
          </a>
        </div>
        <table className="cal" aria-labelledby="cald-label">
          <thead>
            <tr>
              {WEEKDAYS.map((w) => (
                <th key={w} scope="col">
                  <abbr title={w}>{w[0]}</abbr>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {mo.weeks.map((wk, i) => (
              <tr key={i}>
                {wk.map((c, j) =>
                  c ? (
                    <td key={c.key}>
                      <a
                        className={['day', c.events.length ? 'has' : '', c.today ? 'today' : ''].join(' ')}
                        href={hrefFor(p.base, { month: mo.key, day: c.key })}
                        aria-label={c.label}
                        aria-current={c.selected ? 'true' : undefined}
                        onClick={(e) => go(e, mo.key, c.key)}
                      >
                        {c.day}
                      </a>
                    </td>
                  ) : (
                    <td key={`b${j}`} />
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="agenda" aria-live="polite">
          <h3>{mo.selectedLabel}</h3>
          {mo.selectedEvents.length ? (
            mo.selectedEvents.map((e) => (
              <div className="ev" key={e.title}>
                <span>
                  {e.title}
                  <small>{e.time}</small>
                </span>
                <a href="/calendar">Details</a>
              </div>
            ))
          ) : (
            <p className="none">Nothing scheduled. Days with a dot have events.</p>
          )}
        </div>
      </div>
      <div className="state">
        <b>server rendered</b> {p.renderedAt} · month={p.month ?? 'default'} · day={p.day ?? 'default'}
        {log.map((l) => `\n${l}`)}
      </div>
    </div>
  );
}
