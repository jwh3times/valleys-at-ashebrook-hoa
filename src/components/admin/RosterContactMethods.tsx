import { useState } from 'react';
import {
  addContactMethod,
  endContactMethod,
  setPreferredContactMethod,
  voidContactMethod,
  type ContactChannel,
  type RosterContactMethodRow,
} from '../../lib/roster-admin';
import { formatDate } from '../../lib/format';
import { CONTACT_INPUT_LIMITS } from '../../lib/types';
import { EditorActions, RosterEditor } from './RosterEditor';
import { CHANNEL_LABELS, type RosterTools } from './roster-view';

// One Party's Contact Methods (#751): under each owner in the By lot view, as
// the artboard draws them, and beside the Parties table for anyone who owns
// nothing. Each row says its channel, the value, Preferred, and since when,
// with Set preferred, End and Void.

const EMPTY_FORM = {
  channel: 'email' as ContactChannel,
  value: '',
  startDay: '',
  isPreferred: false,
};

/** The row's line under the value: since when, and how it ended. */
function sinceText(contact: RosterContactMethodRow): string {
  const since = contact.startDay
    ? `Since ${formatDate(contact.startDay)}`
    : 'Start day not recorded';
  const ended = contact.endDay ? ` · Ended ${formatDate(contact.endDay)}` : '';
  return `${since}${ended}${contact.voided ? ' · Voided' : ''}`;
}

export default function RosterContactMethods({
  tools,
  partyId,
  partyName,
  idPrefix,
}: {
  tools: RosterTools;
  partyId: string;
  /** The Party's display name as the route rendered it. */
  partyName: string;
  /** Keeps the forms' ids apart where two lists could share a page. */
  idPrefix: string;
}) {
  const { roster, busy, run, reload } = tools;
  const contacts = roster.contactMethods.filter(
    (contact) => contact.partyId === partyId,
  );
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [endingId, setEndingId] = useState<string | null>(null);
  const [endDay, setEndDay] = useState('');

  const ids = {
    channel: `${idPrefix}-contact-channel`,
    value: `${idPrefix}-contact-value`,
    start: `${idPrefix}-contact-start`,
    endDay: `${idPrefix}-contact-end-day`,
  };

  function submitContact() {
    const startDay = form.startDay.trim();
    void run(async () => {
      await addContactMethod({
        partyId,
        channel: form.channel,
        value: form.value.trim(),
        startDay: startDay === '' ? undefined : startDay,
        isPreferred: form.isPreferred,
      });
      setForm(EMPTY_FORM);
      setAdding(false);
      await reload();
    }, 'Contact method added.');
  }

  function submitEnd() {
    const contactMethodId = endingId;
    if (!contactMethodId) return;
    const day = endDay.trim();
    void run(async () => {
      await endContactMethod({
        contactMethodId,
        endDay: day === '' ? undefined : day,
      });
      setEndingId(null);
      setEndDay('');
      await reload();
    }, 'Contact method ended.');
  }

  function removeContact(contactMethodId: string) {
    void run(async () => {
      await voidContactMethod(contactMethodId);
      await reload();
    }, 'Contact method voided.');
  }

  function preferContact(contactMethodId: string) {
    void run(async () => {
      await setPreferredContactMethod(contactMethodId);
      await reload();
    }, 'Preferred contact method set.');
  }

  return (
    <div className="roster-contacts">
      {contacts.length === 0 ? (
        <p className="admin-manager__note">No contact methods recorded.</p>
      ) : (
        <ul
          className="roster-contacts__list"
          aria-label={`Contact methods: ${partyName}`}
        >
          {contacts.map((contact) => {
            const channel = CHANNEL_LABELS[contact.channel];
            const value = contact.redacted ? 'Redacted' : (contact.value ?? '');
            // The row's identity for its buttons' names: the party, then the
            // channel and value the row shows.
            const row = `${partyName}: ${channel} ${value}`;
            const live = !contact.voided && contact.endDay === null;
            return (
              <li key={contact.id} className="roster-contact">
                <span className="badge roster-contact__channel">{channel}</span>
                <span className="roster-contact__main">
                  <span className="roster-contact__value">{value}</span>
                  {contact.isPreferred && (
                    <>
                      {' '}
                      <span className="badge roster-contact__preferred">
                        Preferred
                      </span>
                    </>
                  )}
                  <span className="roster-contact__since">
                    {sinceText(contact)}
                  </span>
                </span>
                {!contact.voided && (
                  <span className="roster-buttons">
                    {live && !contact.isPreferred && (
                      <button
                        type="button"
                        className="btn btn--small btn--secondary"
                        aria-label={`Set preferred contact method for ${row}`}
                        onClick={() => preferContact(contact.id)}
                        disabled={busy}
                      >
                        Set preferred
                      </button>
                    )}
                    {live && (
                      <button
                        type="button"
                        className="btn btn--small btn--secondary"
                        aria-label={`End contact method for ${row}`}
                        onClick={() => {
                          setEndingId(contact.id);
                          setEndDay('');
                        }}
                      >
                        End
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn--small btn--quiet btn--danger-text"
                      aria-label={`Void contact method for ${row}`}
                      onClick={() => removeContact(contact.id)}
                      disabled={busy}
                    >
                      Void
                    </button>
                  </span>
                )}
                {endingId === contact.id && (
                  <RosterEditor
                    inline
                    title="End this contact method"
                    closeLabel="Close: End this contact method"
                    onClose={() => setEndingId(null)}
                    onSubmit={submitEnd}
                  >
                    <div className="field">
                      <label htmlFor={ids.endDay}>
                        End day (defaults to today)
                      </label>
                      <input
                        id={ids.endDay}
                        type="date"
                        value={endDay}
                        onChange={(e) => setEndDay(e.target.value)}
                        disabled={busy}
                      />
                    </div>
                    <EditorActions
                      submit="End contact method"
                      busy={busy}
                      onCancel={() => setEndingId(null)}
                    />
                  </RosterEditor>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Stays on the page while its form is open, so the form can hand
          focus back to it when it closes. */}
      <button
        type="button"
        className="roster-add"
        aria-label={`Add a contact method for ${partyName}`}
        aria-expanded={adding}
        onClick={() => setAdding(true)}
      >
        Add a contact method
      </button>
      {adding && (
        <RosterEditor
          inline
          title="Add a contact method"
          closeLabel="Close: Add a contact method"
          onClose={() => setAdding(false)}
          onSubmit={submitContact}
        >
          <div className="admin-manager__pair">
            <div className="field">
              <label htmlFor={ids.channel}>Channel</label>
              <select
                id={ids.channel}
                value={form.channel}
                onChange={(e) =>
                  setForm({
                    ...form,
                    channel: e.target.value as ContactChannel,
                  })
                }
                disabled={busy}
              >
                <option value="email">Email</option>
                <option value="sms">Text message</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor={ids.value}>Value</label>
              <input
                id={ids.value}
                type="text"
                maxLength={CONTACT_INPUT_LIMITS[form.channel]}
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
                required
                disabled={busy}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor={ids.start}>Start day (optional)</label>
            <input
              id={ids.start}
              type="date"
              value={form.startDay}
              onChange={(e) => setForm({ ...form, startDay: e.target.value })}
              disabled={busy}
            />
          </div>
          <label className="admin-check">
            <input
              type="checkbox"
              checked={form.isPreferred}
              onChange={(e) =>
                setForm({ ...form, isPreferred: e.target.checked })
              }
              disabled={busy}
            />
            <span className="admin-check__mark" aria-hidden="true" />
            Make this the preferred method on its channel
          </label>
          <EditorActions
            submit="Add contact method"
            busy={busy}
            onCancel={() => setAdding(false)}
          />
        </RosterEditor>
      )}
    </div>
  );
}
