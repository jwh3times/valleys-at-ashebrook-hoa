import { useEffect, useRef, useState, type ReactNode } from 'react';
import Dialog from '../ui/Dialog';
import { MODAL_FOCUSABLE, handleModalKeyDown } from '../react/modalKeyDown';

// The decision dialog of a board request queue (#294 slice 3), drawn as the
// Tenancy Requests card queue's `Dialog` (#749, spec #715). The Tenants panel
// is the first queue. A modal on the native `<dialog>`, which keeps the rest
// of the page out of reach: Escape cancels unless the dialog is busy, Tab
// cycles inside it, and focus returns to whatever opened it when it closes.
// The owner mounts it to open it and unmounts it to close it.

interface Props {
  title: string;
  confirmLabel: string;
  /**
   * The confirm button's accessible name when it should carry the record
   * ("Delete report: <topic>") while its text stays the bare verb, as a row's
   * actions are named (AGENTS.md). Its text is the name when omitted. The
   * name must contain `confirmLabel` word for word, best at its start, so a
   * person who speaks the visible words reaches it (WCAG 2.5.3, which the
   * pages check's axe scan enforces).
   */
  confirmName?: string;
  /** The confirm button takes something away (Refuse), so it is red. */
  danger?: boolean;
  /** False keeps the confirm button disabled, e.g. until a reason is typed. */
  canConfirm?: boolean;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children: ReactNode;
}

export default function QueueDialog({
  title,
  confirmLabel,
  confirmName,
  danger = false,
  canConfirm = true,
  busy,
  onConfirm,
  onCancel,
  children,
}: Props) {
  const bodyRef = useRef<HTMLDivElement>(null);
  // Read while rendering, before the browser's showModal moves focus into
  // the dialog, so it is the control that opened it.
  const [opener] = useState(() =>
    typeof document !== 'undefined' &&
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null,
  );

  useEffect(() => {
    // The dialog's own effect has shown it by now (a child's effects run
    // first); an engine without showModal moves no focus, so do it here.
    bodyRef.current
      ?.closest('dialog')
      ?.querySelector<HTMLElement>(MODAL_FOCUSABLE)
      ?.focus();
    return () => opener?.focus();
  }, [opener]);

  return (
    // Escape and Tab bubble here from inside the dialog. Escape is handled
    // here rather than by the browser: its default (the native dialog's own
    // cancel) is always prevented, so a busy dialog stays open. The wrapper
    // is no element of its own to a reader: `presentation`, and
    // `display: contents`.
    <div
      className="admin-queue__dialog"
      role="presentation"
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.preventDefault();
        handleModalKeyDown(
          event,
          bodyRef.current?.closest('dialog') ?? null,
          busy,
          onCancel,
        );
      }}
    >
      <Dialog
        open
        onClose={onCancel}
        title={title}
        actions={
          <>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={onCancel}
              disabled={busy}
            >
              Cancel
            </button>
            <button
              type="button"
              className={danger ? 'btn btn--danger' : 'btn'}
              aria-label={confirmName}
              onClick={onConfirm}
              disabled={busy || !canConfirm}
            >
              {confirmLabel}
            </button>
          </>
        }
      >
        <div ref={bodyRef} className="admin-queue__dialog-body">
          {children}
        </div>
      </Dialog>
    </div>
  );
}
