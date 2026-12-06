import { useState } from 'react';
import Alert from '../ui/Alert';
import { CONTACT_INPUT_LIMITS } from '../../lib/types';
import { useTenancyAction } from './useTenancyAction';

// The request form on `/tenants` (#294 slice 3): ask the board to approve a
// tenant for one of the caller's Lots. The page renders it only while both
// gates are on.

interface Props {
  lots: { lotId: string; address: string }[];
  /** The end-day bounds: after today, and at most the policy's months out. */
  minEndDay: string;
  maxEndDay: string;
}

export default function TenancyRequestForm({
  lots,
  minEndDay,
  maxEndDay,
}: Props) {
  const { busy, error, run } = useTenancyAction();
  const [lotId, setLotId] = useState(lots[0]?.lotId ?? '');
  const [tenantName, setTenantName] = useState('');
  const [channel, setChannel] = useState<'email' | 'sms'>('email');
  const [contact, setContact] = useState('');
  const [scheduledEndDay, setScheduledEndDay] = useState('');

  return (
    <form
      className="dashboard-card"
      aria-labelledby="tenancy-request-title"
      onSubmit={(e) => {
        e.preventDefault();
        void run(
          {
            action: 'request',
            lotId,
            tenantName,
            channel,
            contact,
            scheduledEndDay,
          },
          'request',
        );
      }}
    >
      <h2 id="tenancy-request-title" className="dashboard-card__title">
        Ask the board to approve a tenant
      </h2>
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="dashboard-card__fields">
        {lots.length > 1 && (
          <div className="field">
            <label htmlFor="tenancy-lot">Lot</label>
            <select
              id="tenancy-lot"
              value={lotId}
              onChange={(e) => setLotId(e.target.value)}
            >
              {lots.map((l) => (
                <option key={l.lotId} value={l.lotId}>
                  {l.address}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="field">
          <label htmlFor="tenancy-name">Tenant’s full name</label>
          <input
            id="tenancy-name"
            required
            maxLength={200}
            value={tenantName}
            onChange={(e) => setTenantName(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="tenancy-channel">Contact by</label>
          <select
            id="tenancy-channel"
            value={channel}
            onChange={(e) =>
              setChannel(e.target.value === 'sms' ? 'sms' : 'email')
            }
          >
            <option value="email">Email</option>
            <option value="sms">Text message</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="tenancy-contact">
            {channel === 'email' ? 'Email address' : 'Mobile number'}
          </label>
          <input
            id="tenancy-contact"
            required
            type={channel === 'email' ? 'email' : 'tel'}
            maxLength={CONTACT_INPUT_LIMITS[channel]}
            value={contact}
            onChange={(e) => setContact(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="tenancy-end">Access ends on</label>
          <input
            id="tenancy-end"
            required
            type="date"
            min={minEndDay}
            max={maxEndDay}
            value={scheduledEndDay}
            onChange={(e) => setScheduledEndDay(e.target.value)}
            aria-describedby="tenancy-end-hint"
          />
          <span id="tenancy-end-hint" className="field__hint">
            Any day after today, up to {maxEndDay}. The board sees the name and
            contact you give; a refused or withdrawn request keeps neither.
          </span>
        </div>
      </div>
      <div className="dashboard-card__actions">
        <button type="submit" className="btn" disabled={busy}>
          Ask the board
        </button>
      </div>
    </form>
  );
}
