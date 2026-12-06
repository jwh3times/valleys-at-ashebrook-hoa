import type { DuesSettings } from '../../lib/types';
import Alert from '../ui/Alert';

interface Props {
  /** Dues settings (read server-side and passed in). */
  dues: DuesSettings;
}

/**
 * The dues page's body on the Member dashboard (#725): the annual assessment
 * as the stat row's card, then a card listing each way to pay.
 */
export default function DuesInfo({ dues }: Props) {
  const hasOptions = dues.paymentOptions.length > 0;

  return (
    <>
      <div className="dashboard-page__stats">
        <section className="stat-card" aria-label="Annual assessment">
          <span className="stat-card__label">Annual assessment</span>
          <span className="stat-card__value">{dues.amount}</span>
          <span className="stat-card__note">per household</span>
          {dues.dueDate && (
            <span className="stat-card__note">{dues.dueDate}</span>
          )}
        </section>
        {dues.notes && (
          <section className="dashboard-card" aria-label="About dues">
            <p className="dashboard-card__text dashboard-card__text--lines">
              {dues.notes}
            </p>
          </section>
        )}
      </div>

      <section className="dashboard-card" aria-labelledby="dues-how-to-pay">
        <h2 id="dues-how-to-pay" className="dashboard-card__title">
          How to pay
        </h2>
        {!hasOptions ? (
          <p className="dashboard-card__text">
            Payment options will be listed here soon. Please contact the board
            for details.
          </p>
        ) : (
          <>
            <ul className="dashboard-card__items">
              {dues.paymentOptions.map((opt, i) => (
                <li key={i} className="dashboard-item">
                  <h3 className="dashboard-item__title">{opt.label}</h3>
                  {opt.details && (
                    <p className="dashboard-item__meta dashboard-card__text--lines">
                      {opt.details}
                    </p>
                  )}
                  {opt.url && (
                    <a
                      className="btn btn--small btn--secondary dashboard-item__action"
                      href={opt.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Pay with {opt.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
            <Alert tone="info">
              Please include your <strong>street address</strong> in the payment
              note so the treasurer can record it correctly.
            </Alert>
          </>
        )}
      </section>
    </>
  );
}
