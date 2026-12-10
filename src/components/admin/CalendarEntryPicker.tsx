import { useEffect, useRef, useState } from 'react';
import { fetchCalendarEntryOptions } from '../../lib/admin';
import { dotLine, type CalendarEntryOptions } from '../../lib/calendar';

interface Props {
  /** The select's id; its hint is `${id}-hint`. */
  id: string;
  /** The record's day as the date input holds it: YYYY-MM-DD, or ''. */
  date: string;
  /** The linked entry's id, or null for none. */
  value: string | null;
  onChange: (value: string | null) => void;
  /**
   * Choose the day's only entry unasked: on for a new record, off for one
   * being edited, whose link (or its absence) the board already settled.
   */
  preselect: boolean;
}

type Loaded =
  | { date: string; options: CalendarEntryOptions }
  | { date: string; failed: true };

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The meeting and election forms' "Association Calendar entry" field (#739, spec #715):
 * the cached Association Calendar entries on the record's day, so the board
 * links the record to the entry it is and the Community Calendar shows the
 * pair once. Nothing is matched automatically: a day with one entry has it
 * chosen for a new record, and the board confirms it by saving. Hidden while
 * no Association Calendar is configured.
 */
export default function CalendarEntryPicker({
  id,
  date,
  value,
  onChange,
  preselect,
}: Props) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  // The entry this field chose by itself, so a changed date that lacks it
  // moves on rather than keeping another day's entry the board never chose.
  const autoPicked = useRef<string | null>(null);
  const latest = useRef({ value, onChange, preselect });
  useEffect(() => {
    latest.current = { value, onChange, preselect };
  });

  useEffect(() => {
    if (!ISO_DATE.test(date)) return;
    let live = true;
    async function load() {
      try {
        const options = await fetchCalendarEntryOptions(date);
        if (!live) return;
        setLoaded({ date, options });
        const current = latest.current;
        const ids = options.entries.map((entry) => entry.id);
        const stale =
          current.value !== null &&
          current.value === autoPicked.current &&
          !ids.includes(current.value);
        if (
          current.preselect &&
          (current.value === null || stale) &&
          ids.length === 1
        ) {
          autoPicked.current = ids[0];
          current.onChange(ids[0]);
        } else if (stale) {
          autoPicked.current = null;
          current.onChange(null);
        }
      } catch {
        if (live) setLoaded({ date, failed: true });
      }
    }
    void load();
    return () => {
      live = false;
    };
  }, [date]);

  if (!ISO_DATE.test(date) || loaded === null) return null;
  if ('options' in loaded && !loaded.options.configured) return null;

  const current = loaded.date === date;
  const entries = current && 'options' in loaded ? loaded.options.entries : [];
  const listed = value === null || entries.some((entry) => entry.id === value);
  const hint = !current
    ? 'Loading the Association Calendar’s entries for this day…'
    : 'failed' in loaded
      ? 'The Association Calendar’s entries could not be loaded. Saving keeps the link as it is.'
      : entries.length === 0
        ? 'The Association Calendar has no entry on this day.'
        : 'Linking shows the pair once on the Community Calendar, at Google’s time and place. While Google’s Calendar API is unavailable, a link to an event imported from another calendar may need choosing again later.';

  return (
    <div className="field" style={{ marginBottom: '16px' }}>
      <label htmlFor={id}>Association Calendar entry (optional)</label>
      <select
        id={id}
        aria-describedby={`${id}-hint`}
        value={value ?? ''}
        onChange={(e) => {
          autoPicked.current = null;
          onChange(e.target.value === '' ? null : e.target.value);
        }}
      >
        <option value="">None</option>
        {entries.map((entry) => (
          <option key={entry.id} value={entry.id}>
            {dotLine([entry.title, entry.time, entry.place])}
          </option>
        ))}
        {!listed && value !== null && (
          <option value={value}>The linked entry (not on this day)</option>
        )}
      </select>
      <p id={`${id}-hint`} className="muted" style={{ marginTop: '6px' }}>
        {hint}
      </p>
    </div>
  );
}
