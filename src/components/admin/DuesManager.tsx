import { useEffect, useRef } from 'react';
import { fetchDuesSettings, saveDues } from '../../lib/admin';
import {
  DEFAULT_DUES_SETTINGS,
  type DuesSettings,
  type PaymentOption,
} from '../../lib/types';
import Alert from '../ui/Alert';
import { useAdminResource } from './useAdminResource';

/**
 * Dues settings (#753): what the public Dues page says, as the Form
 * template's card (#722) inside the admin shell, as spec #715 maps it. One
 * form, saved whole: the amount and schedule, then each way to pay as a
 * fieldset of its own.
 */
export default function DuesManager() {
  const {
    data: dues,
    setData: setDues,
    loading,
    busy,
    msg,
    run,
  } = useAdminResource<DuesSettings>(fetchDuesSettings, DEFAULT_DUES_SETTINGS);

  const addButton = useRef<HTMLButtonElement>(null);
  /**
   * Where focus goes once the options have re-rendered: a new option's Label
   * field, or Add option when the option holding focus was removed. Set by
   * the click, spent by the commit that follows it.
   */
  const focusAfter = useRef<number | 'add' | null>(null);
  const optionCount = dues.paymentOptions.length;
  useEffect(() => {
    const target = focusAfter.current;
    if (target === null) return;
    focusAfter.current = null;
    if (target === 'add') addButton.current?.focus();
    else document.getElementById(`dues-option-${target}-label`)?.focus();
  });

  function updateOption(i: number, patch: Partial<PaymentOption>) {
    setDues((prev) => ({
      ...prev,
      paymentOptions: prev.paymentOptions.map((o, idx) =>
        idx === i ? { ...o, ...patch } : o,
      ),
    }));
  }

  function addOption() {
    focusAfter.current = optionCount;
    setDues((prev) => ({
      ...prev,
      paymentOptions: [
        ...prev.paymentOptions,
        { label: '', details: '', url: '' },
      ],
    }));
  }

  function removeOption(i: number) {
    focusAfter.current = 'add';
    setDues((prev) => ({
      ...prev,
      paymentOptions: prev.paymentOptions.filter((_, idx) => idx !== i),
    }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const cleaned: DuesSettings = {
      ...dues,
      paymentOptions: dues.paymentOptions.filter(
        (o) => o.label.trim() || o.details.trim(),
      ),
    };
    await run(async () => {
      await saveDues(cleaned);
      setDues(cleaned);
    }, 'Dues information saved.');
  }

  const head = (
    <>
      <div className="admin-manager__head">
        <div>
          <p className="admin-page__eyebrow">Lots and money</p>
          <h1 className="admin-page__title">Dues</h1>
        </div>
      </div>
      <p className="admin-money__lead">
        The amount, due date and ways to pay shown on the public Dues page.
      </p>
    </>
  );

  if (loading)
    return (
      <div className="admin-manager admin-dues">
        {head}
        <p className="admin-manager__empty">Loading…</p>
      </div>
    );

  return (
    <div className="admin-manager admin-dues">
      {head}
      {msg && (
        <Alert tone={msg.startsWith('Error:') ? 'danger' : 'success'}>
          {msg}
        </Alert>
      )}

      <form
        className="form-page__card form-page__form"
        aria-label="Dues information"
        onSubmit={handleSave}
      >
        <h2 id="dues-amount-heading" className="admin-money__heading">
          Amount and schedule
        </h2>
        <div className="form-page__row">
          <div className="field">
            <label htmlFor="dues-amount">Amount</label>
            <input
              id="dues-amount"
              type="text"
              value={dues.amount}
              onChange={(e) => setDues({ ...dues, amount: e.target.value })}
              placeholder="e.g. $250 / year"
            />
          </div>
          <div className="field">
            <label htmlFor="dues-due-date">Due date or schedule</label>
            <input
              id="dues-due-date"
              type="text"
              value={dues.dueDate}
              onChange={(e) => setDues({ ...dues, dueDate: e.target.value })}
              placeholder="e.g. Due by January 31"
            />
          </div>
        </div>
        <div className="field">
          <label htmlFor="dues-notes">
            Notes{' '}
            <span className="admin-manager__label-hint">(late fees, etc.)</span>
          </label>
          <textarea
            id="dues-notes"
            value={dues.notes}
            onChange={(e) => setDues({ ...dues, notes: e.target.value })}
          />
        </div>

        <div className="admin-dues__options-head">
          <h2 className="admin-money__heading">Payment options</h2>
          <button
            ref={addButton}
            type="button"
            className="btn btn--small btn--secondary"
            onClick={addOption}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            Add option
          </button>
        </div>

        {dues.paymentOptions.length === 0 && (
          <p className="admin-manager__note">
            No payment options yet. Add one with Add option.
          </p>
        )}

        {dues.paymentOptions.map((opt, i) => {
          const name = opt.label.trim() || `option ${i + 1}`;
          return (
            <fieldset key={i} className="admin-dues__option">
              <legend>{opt.label.trim() || `Option ${i + 1}`}</legend>
              <div className="form-page__row">
                <div className="field">
                  <label htmlFor={`dues-option-${i}-label`}>Label</label>
                  <input
                    id={`dues-option-${i}-label`}
                    type="text"
                    value={opt.label}
                    onChange={(e) => updateOption(i, { label: e.target.value })}
                    placeholder="e.g. PayPal, Venmo, Zelle, Check"
                  />
                </div>
                <div className="field">
                  <label htmlFor={`dues-option-${i}-url`}>
                    Button link{' '}
                    <span className="admin-manager__label-hint">
                      (optional)
                    </span>
                  </label>
                  <input
                    id={`dues-option-${i}-url`}
                    type="url"
                    value={opt.url ?? ''}
                    onChange={(e) => updateOption(i, { url: e.target.value })}
                    placeholder="https://paypal.me/..."
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor={`dues-option-${i}-details`}>
                  Details or instructions
                </label>
                <textarea
                  id={`dues-option-${i}-details`}
                  value={opt.details}
                  onChange={(e) => updateOption(i, { details: e.target.value })}
                  placeholder="Handle, address, or instructions"
                />
              </div>
              <button
                type="button"
                className="btn btn--small btn--quiet btn--danger-text"
                aria-label={`Remove payment option: ${name}`}
                onClick={() => removeOption(i)}
              >
                {/* The visible words begin the accessible name (WCAG 2.5.3). */}
                Remove payment option
              </button>
            </fieldset>
          );
        })}

        <div className="form-page__actions">
          <button className="btn" type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save dues information'}
          </button>
        </div>
      </form>
    </div>
  );
}
