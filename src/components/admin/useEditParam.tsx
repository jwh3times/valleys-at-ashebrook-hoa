import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { replaceSearchParam } from '../../lib/url-params';
import Alert from '../ui/Alert';

// `?edit=<id>` (#746, spec #715): a link that opens one record in its panel,
// as jump search's results do. Announcements, Documents, Meetings,
// Resolutions and Elections read it once their list has loaded and open the
// record through their own `startEdit`; an id the list lacks (unknown, or
// gone since the link was made) leaves the list showing, with a notice.
// From then on the URL follows the editor with `history.replaceState`, so
// copying or refreshing it reopens what is on screen.

/** What a panel says when `?edit=` names a record its list lacks. */
export const RECORD_NOT_FOUND = 'That record wasn’t found.';

export interface EditParam<T extends { id: string }> {
  /** The panel's list, and whether its first read is still under way. */
  items: T[];
  loading: boolean;
  /** Whether that read failed: then an empty list proves nothing. */
  loadFailed: boolean;
  /** The record the editor holds, or null. */
  editingId: string | null;
  /** The panel's own `startEdit`. It may finish later, as Meetings' does. */
  open: (item: T) => void;
  /**
   * Why the panel will not open `item` for editing, or null when it will:
   * the same rule that decides whether its row offers Edit.
   */
  refusal?: (item: T) => string | null;
}

/**
 * Open the record `?edit=` names once the list has loaded, then keep `?edit=`
 * equal to `editingId`. Returns the notice to show for a `?edit=` that could
 * not be opened, or '' — until a record is opened.
 */
export function useEditParam<T extends { id: string }>({
  items,
  loading,
  loadFailed,
  editingId,
  open,
  refusal,
}: EditParam<T>): string {
  const [notice, setNotice] = useState('');
  /** Whether `?edit=` has been read: it is read once, after the list. */
  const [read, setRead] = useState(false);
  /**
   * The id the URL still names while it has not been opened: an open in
   * flight, or a list that failed to load. The URL keeps it until a record
   * is opened, so a refresh tries again.
   */
  const pending = useRef<string | null>(null);

  useEffect(() => {
    if (loading || read) return;
    // Reading the URL and opening (which may scroll, or fetch the record) are
    // effects, so this runs in one, once the list it needs has arrived.
    // State is set here once, from inside a nested function as the lint's
    // shape check expects (AGENTS.md); this is not the mount-fetch shape.
    function openFromUrl() {
      setRead(true);
      const id = new URLSearchParams(window.location.search).get('edit');
      if (id === null) return;
      if (loadFailed) {
        pending.current = id;
        return;
      }
      const item = items.find((i) => i.id === id);
      const refused = item && refusal ? refusal(item) : null;
      if (!item) setNotice(RECORD_NOT_FOUND);
      else if (refused) setNotice(refused);
      else {
        pending.current = id;
        open(item);
      }
    }
    openFromUrl();
  }, [loading, read, loadFailed, items, open, refusal]);

  // From the commit after the read on, which drops a `?edit=` nothing could
  // open, the URL follows the editor. A layout effect, so the URL changes in
  // the same commit as the screen: a passive one runs a task later, and until
  // then the URL still names what the screen no longer shows (#901).
  useLayoutEffect(() => {
    if (!read) return;
    function follow() {
      if (editingId === null && pending.current !== null) return;
      pending.current = null;
      replaceSearchParam('edit', editingId);
      if (editingId !== null) setNotice('');
    }
    follow();
  }, [read, editingId]);

  return notice;
}

/**
 * The notice for a `?edit=` that could not be opened, or nothing. A warning,
 * so it is announced politely: nothing the board did failed.
 */
export function EditParamNotice({ notice }: { notice: string }) {
  if (!notice) return null;
  return <Alert tone="warning">{notice}</Alert>;
}
