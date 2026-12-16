import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchBoardMembers,
  promoteToBoard,
  demoteFromBoard,
} from '../../lib/admin';
import type { MemberUser } from '../../lib/types';
import Alert from '../ui/Alert';
import { useAdminResource } from './useAdminResource';
import { useNewParam } from './useSearchParam';

// The Board access panel in the Announcements layout (#752, spec #715): the
// board admins as a table, and the promote form in an editor beside it, opened
// by "Promote an account" (`?new`). Board access is the access level; who
// serves on the board is the Board service panel's.

export default function BoardAccessManager() {
  const {
    data: board,
    loading,
    reload,
    busy,
    msg,
    setMsg,
    run,
  } = useAdminResource<MemberUser[]>(fetchBoardMembers, []);
  const [email, setEmail] = useState('');
  const [open, setOpen] = useState(false);

  const newButton = useRef<HTMLButtonElement>(null);
  const emailField = useRef<HTMLInputElement>(null);

  const openNew = useCallback(() => setOpen(true), []);
  useNewParam({ creating: open, openNew });

  function close() {
    setOpen(false);
    setEmail('');
  }

  // Focus follows the editor: into its field when it opens, and back to the
  // button that opened it when it closes.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current) emailField.current?.focus();
    if (!open && wasOpen.current) newButton.current?.focus();
    wasOpen.current = open;
  }, [open]);

  async function promote(e: React.FormEvent) {
    e.preventDefault();
    await run(async () => {
      await promoteToBoard(email.trim());
      close();
      await reload();
    }, 'Promoted to board admin.');
  }

  // Not routed through `run`: demote intentionally leaves `busy` untouched (the
  // promote button shouldn't disable while a demote is in flight).
  async function demote(u: MemberUser) {
    setMsg('');
    try {
      await demoteFromBoard(u.id);
      setMsg('Board admin demoted.');
      await reload();
    } catch (err: unknown) {
      const message =
        (err as { message?: string } | null)?.message ?? 'could not demote.';
      setMsg('Error: ' + message);
    }
  }

  const isError = msg.startsWith('Error:');

  return (
    <div className="admin-manager">
      <div className="admin-manager__head">
        <div>
          <p className="admin-page__eyebrow">People and access</p>
          <h1 className="admin-page__title">Board access</h1>
        </div>
        <button
          ref={newButton}
          type="button"
          className="btn"
          onClick={() => {
            if (open) emailField.current?.focus();
            else openNew();
          }}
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
          Promote an account
        </button>
      </div>
      <p className="admin-manager__note">
        Board admin sign-in access. For a handoff, the outgoing admin promotes
        the incoming one, then the incoming admin demotes the outgoing one. The
        last remaining board admin can’t be demoted.
      </p>

      {msg && <Alert tone={isError ? 'danger' : 'success'}>{msg}</Alert>}

      <div className="admin-manager__body">
        <div className="admin-manager__table">
          {loading ? (
            <p className="admin-manager__empty">Loading…</p>
          ) : board.length === 0 ? (
            <p className="admin-manager__empty">No board admins.</p>
          ) : (
            <table className="data-table data-table--stack">
              <caption className="sr-only">Current board admins</caption>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Email</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {board.map((u) => (
                  <tr key={u.id}>
                    <th scope="row" className="data-table__title">
                      {u.name}
                    </th>
                    <td>
                      <span className="data-table__label">Email</span> {u.email}
                    </td>
                    <td className="data-table__actions">
                      <div className="data-table__buttons">
                        <button
                          type="button"
                          className="btn btn--small btn--quiet btn--danger-text"
                          aria-label={`Demote board administrator: ${u.name} (${u.email})`}
                          onClick={() => void demote(u)}
                        >
                          Demote
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {open && (
          <form
            className="admin-manager__editor"
            aria-label="Promote an account"
            onSubmit={promote}
          >
            <div className="admin-manager__editor-head">
              <h2 className="admin-manager__editor-title">
                Promote an account
              </h2>
              <button
                type="button"
                className="btn btn--secondary btn--icon"
                aria-label="Close the editor"
                onClick={close}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 14 14"
                  aria-hidden="true"
                >
                  <path
                    d="m3 3 8 8M11 3l-8 8"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
            <div className="field">
              <label htmlFor="board-access-email">
                Promote account by email
              </label>
              <input
                ref={emailField}
                id="board-access-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="person@example.com"
                aria-describedby="board-access-email-hint"
                required
              />
              <span id="board-access-email-hint" className="field__hint">
                The account must be linked to a person on the roster who holds a
                current or scheduled board term.
              </span>
            </div>
            <div className="admin-manager__actions">
              <button className="btn" type="submit" disabled={busy}>
                {busy ? 'Promoting…' : 'Promote to board admin'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
