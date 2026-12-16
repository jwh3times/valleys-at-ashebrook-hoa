import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import type { TermSubstitution } from '../../lib/roster-admin';
import type { RosterOption } from './roster-view';

// The Roster panel's forms (#751), in the Announcements editor's look (#748):
// a titled box with a close button, opened beside a table or under the lot it
// acts on. It takes focus when it opens and hands it back to whatever opened
// it when it closes, as the Announcements editor does.

/**
 * Moves focus into `root` on mount (its first field, or `first` when given),
 * and back on unmount to the element that had focus when it first rendered
 * (the button that opened it), when that element is still on the page.
 */
export function useFocusReturn(
  root: React.RefObject<HTMLElement | null>,
  first?: React.RefObject<HTMLElement | null>,
) {
  // Read while rendering, before any effect moves focus: when one editor
  // replaces another, the old one's cleanup runs before this one's effect.
  const [opener] = useState(() =>
    typeof document === 'undefined' ? null : document.activeElement,
  );
  useEffect(() => {
    const box = root.current;
    (
      first?.current ??
      box?.querySelector<HTMLElement>('input, select, textarea') ??
      box?.querySelector<HTMLElement>('button')
    )?.focus();
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [root, first, opener]);
}

function CloseButton({
  label,
  onClose,
}: {
  label: string;
  onClose: () => void;
}) {
  return (
    <button
      type="button"
      className="btn btn--secondary btn--icon"
      aria-label={label}
      onClick={onClose}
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

export function RosterEditor({
  title,
  onSubmit,
  onClose,
  closeLabel,
  inline = false,
  level = 3,
  children,
}: {
  title: string;
  onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
  /** The close button's name; it says which editor it closes. */
  closeLabel?: string;
  /** Under the record it acts on, rather than beside a table. */
  inline?: boolean;
  /** The title's heading level: 2 beside a table, 3 under a lot. */
  level?: 2 | 3;
  children: ReactNode;
}) {
  const root = useRef<HTMLFormElement>(null);
  useFocusReturn(root);
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <form
      ref={root}
      className={`admin-manager__editor roster-editor${inline ? ' roster-editor--inline' : ''}`}
      aria-label={title}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.(e);
      }}
    >
      <div className="admin-manager__editor-head">
        <Heading className="admin-manager__editor-title">{title}</Heading>
        <CloseButton
          label={closeLabel ?? `Close: ${title}`}
          onClose={onClose}
        />
      </div>
      {children}
    </form>
  );
}

/**
 * The editor's box around something that is not one form (a party's Contact
 * Methods, which hold forms of their own): its heading takes focus.
 */
export function RosterPane({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const root = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useFocusReturn(root, heading);
  return (
    <section
      ref={root}
      className="admin-manager__editor roster-editor"
      aria-label={title}
    >
      <div className="admin-manager__editor-head">
        <h2 ref={heading} tabIndex={-1} className="admin-manager__editor-title">
          {title}
        </h2>
        <CloseButton label={`Close: ${title}`} onClose={onClose} />
      </div>
      {children}
    </section>
  );
}

/** A form's Cancel and submit, the primary last, as the artboard draws them. */
export function EditorActions({
  submit,
  busy,
  onCancel,
  cancel = 'Cancel',
}: {
  submit: string;
  busy: boolean;
  onCancel: () => void;
  cancel?: string;
}) {
  return (
    <div className="admin-manager__actions">
      <button
        type="button"
        className="btn btn--secondary"
        onClick={onCancel}
        disabled={busy}
      >
        {cancel}
      </button>
      <button type="submit" className="btn" disabled={busy}>
        {submit}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Substitutions — the escape from terminate-by-default
// ---------------------------------------------------------------------------

export interface SubstitutionDraft {
  termId: string;
  qualifyingLotId: string;
}

export function buildSubstitutions(
  rows: SubstitutionDraft[],
): TermSubstitution[] | undefined {
  const filled = rows.filter(
    (row) => row.termId.trim() !== '' && row.qualifyingLotId !== '',
  );
  return filled.length === 0
    ? undefined
    : filled.map((row) => ({
        termId: row.termId.trim(),
        qualifyingLotId: row.qualifyingLotId,
      }));
}

export function SubstitutionEditor({
  idPrefix,
  rows,
  lots,
  onChange,
  disabled,
}: {
  idPrefix: string;
  rows: SubstitutionDraft[];
  lots: RosterOption[];
  onChange: (next: SubstitutionDraft[]) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="roster-fieldset">
      <legend className="roster-fieldset__legend">
        Board term substitutions (optional)
      </legend>
      <p className="admin-manager__note">
        Any board term this ending affects that is not listed here{' '}
        <strong>terminates by default</strong>. Term IDs come from the Board
        service panel.
      </p>
      {rows.map((row, index) => (
        <div key={index} className="admin-manager__pair">
          <div className="field">
            <label htmlFor={`${idPrefix}-sub-term-${index}`}>Term ID</label>
            <input
              id={`${idPrefix}-sub-term-${index}`}
              type="text"
              value={row.termId}
              onChange={(e) =>
                onChange(
                  rows.map((existing, i) =>
                    i === index
                      ? { ...existing, termId: e.target.value }
                      : existing,
                  ),
                )
              }
              disabled={disabled}
            />
          </div>
          <div className="field">
            <label htmlFor={`${idPrefix}-sub-lot-${index}`}>
              Replacement qualifying lot
            </label>
            <select
              id={`${idPrefix}-sub-lot-${index}`}
              value={row.qualifyingLotId}
              onChange={(e) =>
                onChange(
                  rows.map((existing, i) =>
                    i === index
                      ? { ...existing, qualifyingLotId: e.target.value }
                      : existing,
                  ),
                )
              }
              disabled={disabled}
            >
              <option value="">— choose a lot —</option>
              {lots.map((lot) => (
                <option key={lot.id} value={lot.id}>
                  {lot.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      ))}
      <div className="roster-buttons">
        <button
          className="btn btn--small btn--secondary"
          type="button"
          onClick={() =>
            onChange([...rows, { termId: '', qualifyingLotId: '' }])
          }
          disabled={disabled}
        >
          Add substitution
        </button>
        {rows.length > 0 && (
          <button
            className="btn btn--small btn--secondary"
            type="button"
            onClick={() => onChange(rows.slice(0, -1))}
            disabled={disabled}
          >
            Remove last
          </button>
        )}
      </div>
    </fieldset>
  );
}
