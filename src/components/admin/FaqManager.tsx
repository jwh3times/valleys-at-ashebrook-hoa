import { useRef, useState } from 'react';
import {
  deleteFaqEntry,
  fetchFaqEntries,
  reorderFaqEntries,
  saveFaqEntry,
} from '../../lib/admin';
import {
  FAQ_ANSWER_MAX,
  FAQ_GENTLE_LIMIT,
  FAQ_LINK_LABEL_MAX,
  FAQ_LINK_TARGET_MAX,
  FAQ_QUESTION_MAX,
  FAQ_SHOWN_WHEN,
  FAQ_SHOWN_WHEN_LABELS,
  normalizeFaqInput,
  type FaqEntry,
  type FaqInput,
  type FaqLink,
  type FaqShownWhen,
} from '../../lib/faq';
import type { InputResult } from '../../lib/types';
import Alert from '../ui/Alert';
import { useAdminResource } from './useAdminResource';

// #744 (spec #715): the board's FAQ Entries, live on save. Every entry is
// public, so there is no tier to choose; each has one Shown-when condition
// instead. The route checks every limit again. Drawn as the other managers
// are (#755): the entries in their order beside an editor that stays open,
// a new entry's until an Edit fills it.

interface Form {
  question: string;
  answer: string;
  shownWhen: FaqShownWhen;
  links: [FaqLink, FaqLink];
}

const blankLink = (): FaqLink => ({ label: '', target: '' });

const empty = (): Form => ({
  question: '',
  answer: '',
  shownWhen: 'always',
  links: [blankLink(), blankLink()],
});

/**
 * The row's identity in its actions' names: the question, with the condition
 * when another entry asks the same thing (the seeds ask "Can I vote online?"
 * twice, once per live-voting state).
 */
function rowName(entry: FaqEntry, items: FaqEntry[]): string {
  const shared = items.some(
    (other) => other.id !== entry.id && other.question === entry.question,
  );
  return shared
    ? `${entry.question} (${FAQ_SHOWN_WHEN_LABELS[entry.shownWhen]})`
    : entry.question;
}

/**
 * The editor's fields checked by the route's own rules, so the two cannot
 * disagree. A link pair left wholly blank is no link.
 */
function toInput(form: Form): InputResult<FaqInput> {
  return normalizeFaqInput({
    ...form,
    links: form.links.filter((l) => l.label.trim() || l.target.trim()),
  });
}

export default function FaqManager() {
  const {
    data: items,
    loading,
    reload,
    busy,
    msg,
    setMsg,
    run,
  } = useAdminResource<FaqEntry[]>(fetchFaqEntries, []);
  const [form, setForm] = useState<Form>(empty);
  const [editing, setEditing] = useState<FaqEntry | null>(null);
  const questionField = useRef<HTMLInputElement>(null);

  function setLink(i: 0 | 1, patch: Partial<FaqLink>) {
    const links: Form['links'] = [...form.links];
    links[i] = { ...links[i], ...patch };
    setForm({ ...form, links });
  }

  function startEdit(entry: FaqEntry) {
    setEditing(entry);
    setForm({
      question: entry.question,
      answer: entry.answer,
      shownWhen: entry.shownWhen,
      links: [entry.links[0] ?? blankLink(), entry.links[1] ?? blankLink()],
    });
    setMsg('');
    // The editor sits beside the list, or below it on a phone: focus takes
    // the board there.
    questionField.current?.focus();
  }

  function reset() {
    setEditing(null);
    setForm(empty());
  }

  async function save() {
    const checked = toInput(form);
    if (!checked.ok) {
      setMsg(`Error: ${checked.error}.`);
      return;
    }
    const id = editing?.id;
    await run(
      async () => {
        await saveFaqEntry(checked.value, id);
        reset();
        await reload();
      },
      id ? 'FAQ entry saved.' : 'FAQ entry added.',
    );
  }

  async function move(index: number, by: -1 | 1) {
    const order = items.map((e) => e.id);
    const [moved] = order.splice(index, 1);
    order.splice(index + by, 0, moved);
    await run(async () => {
      await reorderFaqEntries(order);
      await reload();
    }, 'FAQ order saved.');
  }

  async function remove(entry: FaqEntry) {
    if (
      !confirm(
        `Delete “${entry.question}” from the FAQ? This cannot be undone.`,
      )
    )
      return;
    await run(async () => {
      await deleteFaqEntry(entry.id);
      if (editing?.id === entry.id) reset();
      await reload();
    }, 'FAQ entry deleted.');
  }

  const isError = msg.startsWith('Error:');
  const editorTitle = editing ? 'Edit FAQ entry' : 'New FAQ entry';

  return (
    <div className="admin-manager">
      <div className="admin-manager__head">
        <div>
          <p className="admin-page__eyebrow">Content</p>
          <h1 className="admin-page__title">FAQ</h1>
          <p className="admin-manager__intro">
            The questions and answers at the foot of the home page, in this
            order. An entry shows only while its Shown when condition is true,
            so you can prepare an answer before a switch changes. Changes go
            live as soon as you save.
          </p>
        </div>
      </div>

      <Alert tone="info">
        Everything in the FAQ is public: anyone can read it on the home page,
        signed in or not. Keep homeowner-only details out of it.
      </Alert>
      {items.length > FAQ_GENTLE_LIMIT && (
        <Alert tone="warning">
          The FAQ has {items.length} entries. It reads best with no more than{' '}
          {FAQ_GENTLE_LIMIT}, so consider combining or removing a few.
        </Alert>
      )}
      {msg && <Alert tone={isError ? 'danger' : 'success'}>{msg}</Alert>}

      <div className="admin-manager__body">
        <div className="admin-manager__table admin-manager__table--list">
          {loading ? (
            <p className="admin-manager__empty">Loading…</p>
          ) : items.length === 0 ? (
            <p className="admin-manager__empty">
              No entries yet, so the home page leaves the FAQ out.
            </p>
          ) : (
            <ol className="faq-manager__list" aria-label="FAQ entries">
              {items.map((entry, index) => {
                const name = rowName(entry, items);
                return (
                  <li
                    key={entry.id}
                    className="faq-manager__row"
                    aria-current={editing?.id === entry.id ? 'true' : undefined}
                  >
                    <div className="faq-manager__main">
                      <span className="faq-manager__question">
                        {entry.question}
                      </span>
                      <span className="faq-manager__meta">
                        <span className="badge">
                          Shown when: {FAQ_SHOWN_WHEN_LABELS[entry.shownWhen]}
                        </span>
                        {entry.links.length > 0 &&
                          ` Links: ${entry.links.map((l) => l.label).join(', ')}`}
                      </span>
                    </div>
                    <div className="faq-manager__actions">
                      <button
                        type="button"
                        className="btn btn--small btn--secondary"
                        aria-label={`Move up: ${name}`}
                        disabled={busy || index === 0}
                        onClick={() => void move(index, -1)}
                      >
                        Up
                      </button>
                      <button
                        type="button"
                        className="btn btn--small btn--secondary"
                        aria-label={`Move down: ${name}`}
                        disabled={busy || index === items.length - 1}
                        onClick={() => void move(index, 1)}
                      >
                        Down
                      </button>
                      <button
                        type="button"
                        className="btn btn--small btn--secondary"
                        aria-label={`Edit FAQ entry: ${name}`}
                        onClick={() => startEdit(entry)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn--small btn--quiet btn--danger-text"
                        aria-label={`Delete FAQ entry: ${name}`}
                        disabled={busy}
                        onClick={() => void remove(entry)}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <form
          className="admin-manager__editor"
          aria-label={
            editing ? `${editorTitle}: ${rowName(editing, items)}` : editorTitle
          }
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="admin-manager__editor-head">
            <h2 className="admin-manager__editor-title">{editorTitle}</h2>
          </div>
          <div className="field">
            <label htmlFor="faq-question">Question</label>
            <input
              ref={questionField}
              id="faq-question"
              type="text"
              value={form.question}
              maxLength={FAQ_QUESTION_MAX}
              onChange={(e) => setForm({ ...form, question: e.target.value })}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="faq-answer">Answer</label>
            <textarea
              id="faq-answer"
              value={form.answer}
              maxLength={FAQ_ANSWER_MAX}
              rows={5}
              aria-describedby="faq-answer-hint"
              onChange={(e) => setForm({ ...form, answer: e.target.value })}
              required
            />
            <span id="faq-answer-hint" className="field__hint">
              Plain text, up to {FAQ_ANSWER_MAX.toLocaleString('en-US')}{' '}
              characters. Leave a blank line between paragraphs.
            </span>
          </div>
          <div className="field">
            <label htmlFor="faq-shown-when">Shown when</label>
            <select
              id="faq-shown-when"
              value={form.shownWhen}
              aria-describedby="faq-shown-when-hint"
              onChange={(e) =>
                setForm({ ...form, shownWhen: e.target.value as FaqShownWhen })
              }
            >
              {FAQ_SHOWN_WHEN.map((c) => (
                <option key={c} value={c}>
                  {FAQ_SHOWN_WHEN_LABELS[c]}
                </option>
              ))}
            </select>
            <span id="faq-shown-when-hint" className="field__hint">
              Resident mode is official mode off. Live voting on needs official
              mode and live voting both on; Live voting off is every other case.
            </span>
          </div>
          {([0, 1] as const).map((i) => (
            <div key={i} className="admin-manager__pair">
              <div className="field">
                <label htmlFor={`faq-link-${i}-label`}>
                  Link {i + 1} label
                </label>
                <input
                  id={`faq-link-${i}-label`}
                  type="text"
                  value={form.links[i].label}
                  maxLength={FAQ_LINK_LABEL_MAX}
                  onChange={(e) => setLink(i, { label: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor={`faq-link-${i}-target`}>
                  Link {i + 1} address
                </label>
                <input
                  id={`faq-link-${i}-target`}
                  type="text"
                  inputMode="url"
                  autoComplete="off"
                  value={form.links[i].target}
                  maxLength={FAQ_LINK_TARGET_MAX}
                  aria-describedby="faq-link-hint"
                  onChange={(e) => setLink(i, { target: e.target.value })}
                />
              </div>
            </div>
          ))}
          <p id="faq-link-hint" className="admin-manager__note">
            Optional. A page on this site, starting with / (such as
            /documents?category=Forms), or an https:// address.
          </p>
          <div className="admin-manager__actions">
            {editing && (
              <button
                type="button"
                className="btn btn--secondary"
                onClick={reset}
              >
                Cancel
              </button>
            )}
            <button type="submit" className="btn" disabled={busy}>
              {editing ? 'Save entry' : 'Add entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
