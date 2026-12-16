import { useCallback, useRef, useState, type KeyboardEvent } from 'react';
import {
  exportRoster,
  fetchRoster,
  type AdminRoster,
  type RosterExport,
} from '../../lib/roster-admin';
import { associationDateIso } from '../../lib/format';
import Alert from '../ui/Alert';
import RosterLotsView from './RosterLotsView';
import RosterPartiesView from './RosterPartiesView';
import RosterRepresentationsView from './RosterRepresentationsView';
import { rosterLabels, type RosterTools } from './roster-view';
import { useAdminResource } from './useAdminResource';
import { useNewParam, useSearchParam } from './useSearchParam';

// ADR 0022 phase 3e (#221): the writable Roster surface — Lots, Parties,
// Ownerships, Representations and Contact Methods, over the phase 3b routes.
// Restyled as the Roster artboard draws it (#751): three views behind tabs,
// By lot (lot → Owners → Contact Methods, with the ownership transfer form),
// Parties and Representations, each a URL (`?view=`, `?lot=`, `?q=`, `?new`).
//
// Two rules this panel exists to honor:
//
//  - Display names arrive already rendered (a real name, or the durable-ID
//    redaction fallback). They are shown exactly as given and NEVER
//    re-derived here — a privileged variant would defeat redaction.
//  - Every refusal these routes raise is a sentence the board needs to read
//    ("A current board term names this lot as its qualifying lot…"), so the
//    server's plain text is surfaced verbatim through `run()`.

const EMPTY_ROSTER: AdminRoster = {
  lots: [],
  people: [],
  organizations: [],
  ownerships: [],
  representations: [],
  contactMethods: [],
  advisories: { ownerlessLotIds: [] },
};

const VIEWS = [
  { key: 'lots', label: 'By lot' },
  { key: 'parties', label: 'Parties' },
  { key: 'representations', label: 'Representations' },
] as const;

type ViewKey = (typeof VIEWS)[number]['key'];

/** `?view=`: the By lot view is the panel's own, so it is the bare URL. */
function parseView(value: string | null): ViewKey {
  return VIEWS.find((view) => view.key === value)?.key ?? 'lots';
}

// The export is a recorded act, not a read: the wording states both
// consequences before the board commits to it.
const EXPORT_CONFIRM =
  'Export the full roster?\n\n' +
  'This export is permanently recorded as an Access Event, and it removes ' +
  'personal data from the system’s control.\n\n' +
  'Continue?';

function downloadJson(data: RosterExport) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `roster-export-${associationDateIso(new Date(data.generatedAt))}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function RosterAdminPanel() {
  const {
    data: roster,
    loading,
    reload,
    busy,
    msg,
    setMsg,
    run,
  } = useAdminResource<AdminRoster>(fetchRoster, EMPTY_ROSTER);

  const [viewParam, setViewParam] = useSearchParam('view');
  const view = parseView(viewParam);
  const [query, setQuery] = useSearchParam('q');
  const [lotParam, setLotParam] = useSearchParam('lot');
  const [adding, setAdding] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  function show(next: ViewKey) {
    setViewParam(next === 'lots' ? null : next);
    // The finder and the chosen lot belong to the By lot view.
    if (next !== 'lots') {
      setQuery(null);
      setLotParam(null);
      setAdding(false);
    }
  }

  const openNew = useCallback(() => {
    setViewParam(null);
    setAdding(true);
  }, [setViewParam]);
  useNewParam({ creating: adding, openNew });

  // An APG tablist with automatic activation: the arrow keys move and
  // select, wrapping, and Home and End jump.
  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = VIEWS.length - 1;
    const next =
      event.key === 'ArrowRight'
        ? index === last
          ? 0
          : index + 1
        : event.key === 'ArrowLeft'
          ? index === 0
            ? last
            : index - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    show(VIEWS[next].key);
    tabs.current[next]?.focus();
  }

  function exportNow() {
    // confirm() BEFORE run() — run() flips `busy`, and a dialog inside it
    // would hold the panel busy while the prompt sits open.
    if (!window.confirm(EXPORT_CONFIRM)) return;
    void run(async () => {
      const data = await exportRoster();
      downloadJson(data);
    }, 'Roster exported. The export is recorded as an Access Event.');
  }

  const tools: RosterTools = {
    roster,
    labels: rosterLabels(roster),
    busy,
    run,
    reload,
    setMsg,
  };

  return (
    <div className="admin-manager roster">
      <div className="admin-manager__head">
        <div className="roster__intro">
          <p className="admin-page__eyebrow">People and access</p>
          <h1 className="admin-page__title">Roster</h1>
          <p className="roster__lede">
            The durable roster: lots, parties, ownerships, representations and
            contact methods. Every change here is recorded in the audit ledger,
            and corrections are recorded rather than erasing what was there.
          </p>
        </div>
        <div className="roster-buttons">
          <button
            className="btn btn--secondary"
            type="button"
            onClick={exportNow}
            disabled={busy}
          >
            Export roster
          </button>
          <button
            className="btn"
            type="button"
            aria-expanded={adding}
            onClick={openNew}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            Add a lot
          </button>
        </div>
      </div>

      {msg && (
        <Alert tone={msg.startsWith('Error:') ? 'danger' : 'success'}>
          {msg}
        </Alert>
      )}

      <div
        className="tabs__list roster__tabs"
        role="tablist"
        aria-label="Roster views"
      >
        {VIEWS.map((entry, index) => {
          const on = entry.key === view;
          return (
            <button
              key={entry.key}
              ref={(button) => {
                tabs.current[index] = button;
              }}
              type="button"
              role="tab"
              id={`roster-tab-${entry.key}`}
              className="tabs__tab"
              aria-selected={on}
              aria-controls={on ? `roster-view-${entry.key}` : undefined}
              tabIndex={on ? 0 : -1}
              onClick={() => show(entry.key)}
              onKeyDown={(event) => onTabKey(event, index)}
            >
              {entry.label}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`roster-view-${view}`}
        aria-labelledby={`roster-tab-${view}`}
        className="roster__view"
      >
        {loading ? (
          <p className="roster-empty">Loading…</p>
        ) : view === 'parties' ? (
          <RosterPartiesView tools={tools} />
        ) : view === 'representations' ? (
          <RosterRepresentationsView tools={tools} />
        ) : (
          <RosterLotsView
            tools={tools}
            query={query ?? ''}
            setQuery={setQuery}
            lotParam={lotParam}
            setLotParam={setLotParam}
            adding={adding}
            closeAdding={() => setAdding(false)}
          />
        )}
      </div>
    </div>
  );
}
