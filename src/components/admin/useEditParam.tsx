import { useEffect, useState } from 'react';

// `?edit=<id>` (#746, spec #715): a link that opens one record in its panel,
// as jump search's results do. Announcements, Documents, Meetings,
// Resolutions and Elections read it once their list has loaded and open the
// record through their own `startEdit`; an id the list lacks (unknown, or
// gone since the link was made) leaves the list showing, with a notice.
// From then on the URL follows the editor with `history.replaceState`, so
// copying or refreshing it reopens what is on screen.

/** What a panel says when `?edit=` names a record its list lacks. */
export const RECORD_NOT_FOUND = 'That record wasn’t found.';

/**
 * Set `?<key>=<value>` in the current URL, or remove it for null, keeping
 * every other parameter and the fragment, without adding a history entry.
 */
export function replaceSearchParam(key: string, value: string | null) {
  const url = new URL(window.location.href);
  if (value === null) url.searchParams.delete(key);
  else url.searchParams.set(key, value);
  if (url.href !== window.location.href)
    window.history.replaceState(window.history.state, '', url);
}

/**
 * Open the record `?edit=` names once `loading` ends, then keep `?edit=`
 * equal to `editingId`. Returns whether to show `RECORD_NOT_FOUND`: from a
 * missed `?edit=` until a record is opened.
 */
export function useEditParam<T extends { id: string }>(
  items: T[],
  loading: boolean,
  editingId: string | null,
  open: (item: T) => void,
): boolean {
  const [checked, setChecked] = useState(false);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (loading || checked) return;
    // Declared inside the effect, as the mount-fetch shape is (AGENTS.md).
    function openFromUrl() {
      setChecked(true);
      const id = new URLSearchParams(window.location.search).get('edit');
      if (id === null) return;
      const item = items.find((i) => i.id === id);
      if (item) open(item);
      else setNotFound(true);
    }
    openFromUrl();
  }, [loading, checked, items, open]);

  useEffect(() => {
    // Until the list has been checked, `?edit=` is still to be read.
    if (!checked) return;
    function follow() {
      replaceSearchParam('edit', editingId);
      if (editingId !== null) setNotFound(false);
    }
    follow();
  }, [checked, editingId]);

  return notFound;
}

/** The notice for a `?edit=` that found nothing, or nothing. */
export function RecordNotFound({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="form-message form-message--error" role="status">
      {RECORD_NOT_FOUND}
    </div>
  );
}
