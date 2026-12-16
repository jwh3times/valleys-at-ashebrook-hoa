import { useEffect, useRef, type RefObject } from 'react';

// The pieces the Documents, Meetings, Resolutions and Elections panels share
// (#750), each in the Announcements panel's layout (#748): the New button's
// plus, the toolbar's search box and count, the close button of the editor
// and of the record below the table, and focus that follows each of them.
// Kept to these four panels; the Announcements panel draws the same pieces
// inline.

/** The plus on a panel's primary "New …" button. */
export function PlusIcon() {
  return (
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
  );
}

/** The toolbar's search box: a labelled search input with its icon. */
export function ManagerSearch({
  id,
  label,
  placeholder,
  value,
  onChange,
}: {
  id: string;
  /** The field's accessible name, read by screen readers only. */
  label: string;
  placeholder: string;
  value: string | null;
  onChange: (value: string) => void;
}) {
  return (
    <div className="admin-manager__search">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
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
        id={id}
        className="admin-manager__search-input"
        type="search"
        placeholder={placeholder}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

/**
 * A close button, an icon with a name of its own: the editor's by default, or
 * the record's below the table, named for that record.
 */
export function CloseEditorButton({
  onClick,
  label = 'Close the editor',
}: {
  onClick: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      className="btn btn--secondary btn--icon"
      aria-label={label}
      onClick={onClick}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <path
          d="m3 3 8 8M11 3l-8 8"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}

/** "1 document", "3 documents": the toolbar's count of what it shows. */
export function countOf(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/**
 * Focus follows the editor, as the Announcements panel's does: into `first`
 * when the editor opens or changes record, and back to the control that
 * opened it when it closes (`fallback`, the New button, when that control is
 * gone, as when its row was deleted). `editingKey` is null while the editor
 * is closed. Returns the ref a control sets to itself as it opens the editor.
 * The record below the table follows the same rule, with its heading first.
 */
export function useEditorFocus(
  editingKey: string | null,
  first: RefObject<HTMLElement | null>,
  fallback: RefObject<HTMLElement | null>,
): RefObject<HTMLElement | null> {
  const opener = useRef<HTMLElement | null>(null);
  const shownKey = useRef<string | null>(null);
  useEffect(() => {
    const was = shownKey.current;
    shownKey.current = editingKey;
    if (editingKey !== null && editingKey !== was) first.current?.focus();
    if (editingKey === null && was !== null) {
      const back = opener.current?.isConnected
        ? opener.current
        : fallback.current;
      back?.focus();
    }
  }, [editingKey, first, fallback]);
  return opener;
}
