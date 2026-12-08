import { fetchSiteSettings } from '../../lib/content';
import { saveSite, setSiteGate } from '../../lib/admin';
import {
  DEFAULT_SITE_SETTINGS,
  POPULAR_SEARCH_MAX_LENGTH,
  POPULAR_SEARCHES_MAX,
  SITE_GATE_KEYS,
  type SiteGateKey,
  type SiteSettings,
} from '../../lib/types';
import { HERO_HEADING } from '../../lib/site';
import { useAdminResource } from './useAdminResource';

/**
 * #363: these two gates no longer travel through the whole-blob `PUT` —
 * the server preserves whatever is stored for them regardless of what this
 * form sends. Each toggle instead calls the audited compare-and-swap
 * transition directly, with the value the form loaded with as `expected`,
 * so a stale tab cannot revert a gate someone else already changed.
 */
const GATE_COPY: Record<SiteGateKey, { label: string; help: string }> = {
  officialMode: {
    label: 'Official mode',
    help: 'When off, the site presents as an unofficial resident-run hub: it shows a “not affiliated with the HOA” disclaimer and hides the dues and board features. Turn this on only if the HOA board formally adopts this site.',
  },
  liveVotingEnabled: {
    label: 'Live voting',
    help: 'Enables homeowner election ballots and member-motion votes. Turning this off pauses every open vote without closing it or deleting received votes.',
  },
  lotRecordsEnabled: {
    label: 'Lot records',
    help: 'Publishes each lot’s own private records — dues balances and violations — to the people who hold that lot, and opens the board’s data entry for them. Official mode must be on as well. Turn this on only once the records are loaded and checked: a homeowner reading their own balance is the point, and a wrong one is worse than none.',
  },
  tenantAccessEnabled: {
    label: 'Tenant access',
    help: 'Lets owners ask for accounts for their tenants, which the board approves, and lets approved tenants see the homeowner documents marked Tenant-Visible. Official mode must be on as well. Mark the documents tenants should see before turning this on: until then a tenant sees only the public site.',
  },
  onlinePaymentsEnabled: {
    label: 'Online payments',
    help: 'Lets homeowners pay dues online from their lot records page, by bank account or card. Official mode and lot records must be on as well, and the payment provider must be set up for this site. Turning this off stops new payments only: a payment already started is still recorded when it settles.',
  },
};

export default function SiteManager() {
  const {
    data: site,
    setData: setSite,
    loading,
    busy,
    msg,
    run,
    reload,
  } = useAdminResource<SiteSettings>(fetchSiteSettings, DEFAULT_SITE_SETTINGS);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    // A Popular chip left blank is no chip (#735); the server refuses blanks.
    const popularSearches = site.popularSearches
      .map((word) => word.trim())
      .filter((word) => word !== '');
    await run(
      () => saveSite({ ...site, popularSearches }),
      'Site settings saved.',
    );
  }

  /** Set the Popular chip in field `i`, keeping the other fields' places. */
  function setPopular(i: number, word: string) {
    const words = Array.from(
      { length: POPULAR_SEARCHES_MAX },
      (_, n) => site.popularSearches[n] ?? '',
    );
    words[i] = word;
    setSite({ ...site, popularSearches: words });
  }

  function toggleGate(key: SiteGateKey, next: boolean) {
    const expected = site[key];
    void run(
      async () => {
        // Reload even on a conflict: the checkbox must settle back to
        // whatever is actually stored, not the click the caller just made.
        try {
          await setSiteGate(key, expected, next);
        } finally {
          await reload();
        }
      },
      `${GATE_COPY[key].label} turned ${next ? 'on' : 'off'}.`,
    );
  }

  if (loading)
    return (
      <div className="admin-panel">
        <p className="loading">Loading…</p>
      </div>
    );

  return (
    <form className="admin-panel" onSubmit={handleSave}>
      <div className="admin-bar">
        <h1>Site Settings</h1>
      </div>
      <p className="admin-panel__intro">
        Edit the headline and intro copy that appear across the public pages,
        plus the public contact email.
      </p>

      {msg && (
        <div
          className={
            msg.startsWith('Error:')
              ? 'form-message form-message--error'
              : 'form-message form-message--success'
          }
        >
          {msg}
        </div>
      )}

      <div
        className="panel-card"
        style={{ maxWidth: '620px', marginBottom: '18px' }}
      >
        {SITE_GATE_KEYS.map((key, i) => (
          <div
            className="field"
            style={{ margin: i === 0 ? 0 : '18px 0 0' }}
            key={key}
          >
            <label
              style={{ display: 'flex', gap: '10px', alignItems: 'center' }}
            >
              <input
                type="checkbox"
                checked={site[key]}
                disabled={busy}
                aria-label={`Turn ${GATE_COPY[key].label} ${site[key] ? 'off' : 'on'}`}
                onChange={(e) => toggleGate(key, e.target.checked)}
              />
              <span>{GATE_COPY[key].label}</span>
            </label>
            <p
              style={{
                fontSize: '13px',
                color: 'var(--color-text-muted)',
                marginTop: '6px',
              }}
            >
              {GATE_COPY[key].help}
            </p>
          </div>
        ))}
      </div>

      <div className="panel-card" style={{ maxWidth: '620px' }}>
        <div className="field">
          <label htmlFor="site-welcome-heading">
            Welcome heading (home page)
          </label>
          <input
            id="site-welcome-heading"
            type="text"
            value={site.welcomeHeading}
            placeholder={`Leave blank for “${HERO_HEADING}”`}
            onChange={(e) =>
              setSite({ ...site, welcomeHeading: e.target.value })
            }
          />
        </div>
        <div className="field">
          <label htmlFor="site-welcome-body">Welcome text (home page)</label>
          <textarea
            id="site-welcome-body"
            value={site.welcomeBody}
            placeholder="Leave blank to use the built-in introduction for the site’s mode."
            onChange={(e) => setSite({ ...site, welcomeBody: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="site-contact-email">
            Public contact email (shown on Contact page)
          </label>
          <input
            id="site-contact-email"
            type="email"
            value={site.contactEmail}
            onChange={(e) => setSite({ ...site, contactEmail: e.target.value })}
            placeholder="valleysatashebrook@gmail.com"
          />
        </div>
        <div className="field">
          <label htmlFor="site-disclaimer">Unofficial-site disclaimer</label>
          <textarea
            id="site-disclaimer"
            value={site.disclaimerText}
            onChange={(e) =>
              setSite({ ...site, disclaimerText: e.target.value })
            }
            placeholder="Leave blank to use the built-in disclaimer."
          />
          <p
            style={{
              fontSize: '13px',
              color: 'var(--color-text-muted)',
              marginTop: '6px',
            }}
          >
            Shown in the footer only when official mode is off. Leave blank to
            use the built-in text.
          </p>
        </div>
        <div className="field">
          <label htmlFor="site-about">About page text</label>
          <textarea
            id="site-about"
            rows={8}
            value={site.aboutBody}
            onChange={(e) => setSite({ ...site, aboutBody: e.target.value })}
            placeholder={
              site.officialMode
                ? 'Leave blank to hide the About page.'
                : 'Leave blank to use the built-in About copy.'
            }
          />
          <p
            style={{
              fontSize: '13px',
              color: 'var(--color-text-muted)',
              marginTop: '6px',
            }}
          >
            The public About page. Separate paragraphs with a blank line. With
            official mode off, a blank field uses the built-in text. With
            official mode on, a blank field hides the page.
          </p>
        </div>
        <fieldset className="field" style={{ border: 0, padding: 0 }}>
          <legend>Popular searches (home page and search)</legend>
          <p
            style={{
              fontSize: '13px',
              color: 'var(--color-text-muted)',
              margin: '0 0 8px',
            }}
          >
            Up to {POPULAR_SEARCHES_MAX} words, each a chip that searches the
            site for it. Leave every field blank to hide the Popular line.
          </p>
          <div style={{ display: 'grid', gap: '8px' }}>
            {Array.from({ length: POPULAR_SEARCHES_MAX }, (_, i) => (
              <input
                key={i}
                type="text"
                aria-label={`Popular search ${i + 1}`}
                maxLength={POPULAR_SEARCH_MAX_LENGTH}
                value={site.popularSearches[i] ?? ''}
                onChange={(e) => setPopular(i, e.target.value)}
              />
            ))}
          </div>
        </fieldset>
        <div className="btn-row">
          <button className="btn btn--small" type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save settings'}
          </button>
        </div>
      </div>
    </form>
  );
}
