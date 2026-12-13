import { useState } from 'react';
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
  isFaqLinkTarget,
  type FaqEntry,
  type FaqInput,
  type FaqLink,
  type FaqShownWhen,
} from '../../lib/faq';
import { useAdminResource } from './useAdminResource';

// #744 (spec #715): the board's FAQ Entries, live on save. Every entry is
// public, so there is no tier to choose; each has one Shown-when condition
// instead. The route checks every limit again.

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

const hintStyle = {
  fontSize: '13px',
  color: 'var(--color-text-muted)',
  marginTop: '6px',
};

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

/** The editor's fields as the route takes them, or what is wrong with them. */
function toInput(form: Form): { input: FaqInput } | { error: string } {
  if (!form.question.trim()) return { error: 'An entry needs a question.' };
  if (!form.answer.trim()) return { error: 'An entry needs an answer.' };
  const links: FaqLink[] = [];
  for (const [i, link] of form.links.entries()) {
    const label = link.label.trim();
    const target = link.target.trim();
    if (!label && !target) continue;
    if (!label) return { error: `Link ${i + 1} needs a label.` };
    if (!target) return { error: `Link ${i + 1} needs an address.` };
    if (!isFaqLinkTarget(target))
      return {
        error: `Link ${i + 1} must go to a page on this site, starting with /, or to an https:// address.`,
      };
    links.push({ label, target });
  }
  return {
    input: {
      question: form.question.trim(),
      answer: form.answer.trim(),
      links,
      shownWhen: form.shownWhen,
    },
  };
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function reset() {
    setEditing(null);
    setForm(empty());
  }

  async function save() {
    const checked = toInput(form);
    if ('error' in checked) {
      setMsg(`Error: ${checked.error}`);
      return;
    }
    const id = editing?.id;
    await run(
      async () => {
        await saveFaqEntry(checked.input, id);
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

  return (
    <div className="admin-panel">
      <div className="admin-bar">
        <h1>FAQ</h1>
      </div>
      <p className="admin-panel__intro">
        The questions and answers at the foot of the home page, in this order.
        An entry shows only while its Shown when condition is true, so you can
        prepare an answer before a switch changes. Changes go live as soon as
        you save.
      </p>
      <p className="notice" style={{ marginBottom: '18px' }}>
        Everything in the FAQ is public: anyone can read it on the home page,
        signed in or not. Keep homeowner-only details out of it.
      </p>
      {items.length > FAQ_GENTLE_LIMIT && (
        <p className="notice" style={{ marginBottom: '18px' }}>
          The FAQ has {items.length} entries. It reads best with no more than
          eight, so consider combining or removing a few.
        </p>
      )}

      {msg && (
        <div
          className={
            isError
              ? 'form-message form-message--error'
              : 'form-message form-message--success'
          }
          role={isError ? 'alert' : undefined}
        >
          {msg}
        </div>
      )}

      <form
        className="panel-card"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        style={{ marginBottom: '26px' }}
      >
        <div className="panel-editor__title">
          {editing ? 'Edit FAQ entry' : 'New FAQ entry'}
        </div>
        <div className="field">
          <label htmlFor="faq-question">Question</label>
          <input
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
          <p id="faq-answer-hint" style={hintStyle}>
            Plain text, up to {FAQ_ANSWER_MAX.toLocaleString('en-US')}{' '}
            characters. Leave a blank line between paragraphs.
          </p>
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
          <p id="faq-shown-when-hint" style={hintStyle}>
            Resident mode is official mode off. Live voting on needs official
            mode and live voting both on; Live voting off is every other case.
          </p>
        </div>
        {([0, 1] as const).map((i) => (
          <div
            key={i}
            // Two even columns that stack on a phone: `field-grid`'s fixed
            // 180px second column is too narrow for an address.
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '16px',
              marginBottom: '18px',
            }}
          >
            <div className="field" style={{ margin: 0 }}>
              <label htmlFor={`faq-link-${i}-label`}>Link {i + 1} label</label>
              <input
                id={`faq-link-${i}-label`}
                type="text"
                value={form.links[i].label}
                maxLength={FAQ_LINK_LABEL_MAX}
                onChange={(e) => setLink(i, { label: e.target.value })}
              />
            </div>
            <div className="field" style={{ margin: 0 }}>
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
        <p id="faq-link-hint" style={{ ...hintStyle, marginTop: '-8px' }}>
          Optional. A page on this site, starting with / (such as
          /documents?category=Forms), or an https:// address.
        </p>
        <div className="btn-row">
          <button type="submit" className="btn btn--small" disabled={busy}>
            {editing ? 'Save entry' : 'Add entry'}
          </button>
          {editing && (
            <button
              type="button"
              className="btn btn--outline btn--small"
              onClick={reset}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <p className="loading panel-pad">Loading…</p>
      ) : items.length === 0 ? (
        <p className="muted panel-pad">
          No entries yet, so the home page leaves the FAQ out.
        </p>
      ) : (
        <ul
          className="panel-list"
          style={{ listStyle: 'none', margin: 0, padding: 0 }}
        >
          {items.map((entry, index) => {
            const name = rowName(entry, items);
            return (
              // Four actions don't fit beside a question on a phone, so
              // the row wraps them below it.
              <li
                key={entry.id}
                className="list-row"
                style={{ flexWrap: 'wrap' }}
              >
                <div
                  className="admin-row-main"
                  style={{ flex: '1 1 260px', minWidth: 0 }}
                >
                  <div className="admin-row-title">{entry.question}</div>
                  <div className="admin-row-sub">
                    <span className="badge">
                      Shown when: {FAQ_SHOWN_WHEN_LABELS[entry.shownWhen]}
                    </span>
                    {entry.links.length > 0 &&
                      ` Links: ${entry.links.map((l) => l.label).join(', ')}`}
                  </div>
                </div>
                <div className="row-actions" style={{ alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn btn--outline btn--small"
                    aria-label={`Move up: ${name}`}
                    disabled={busy || index === 0}
                    onClick={() => void move(index, -1)}
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    className="btn btn--outline btn--small"
                    aria-label={`Move down: ${name}`}
                    disabled={busy || index === items.length - 1}
                    onClick={() => void move(index, 1)}
                  >
                    Down
                  </button>
                  <button
                    type="button"
                    className="row-link"
                    aria-label={`Edit FAQ entry: ${name}`}
                    onClick={() => startEdit(entry)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="row-link row-link--danger"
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
        </ul>
      )}
    </div>
  );
}
