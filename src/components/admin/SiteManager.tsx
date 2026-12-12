import { useRef, useState } from 'react';
import { fetchSiteSettings } from '../../lib/content';
import {
  removeHeroPhoto,
  saveHeroPhotoText,
  saveSite,
  setSiteGate,
  uploadHeroPhoto,
} from '../../lib/admin';
import {
  DEFAULT_SITE_SETTINGS,
  POPULAR_SEARCH_MAX_LENGTH,
  POPULAR_SEARCHES_MAX,
  SITE_GATE_KEYS,
  type HeroPhoto,
  type SiteGateKey,
  type SiteSettings,
} from '../../lib/types';
import {
  HERO_PHOTO_ALT_MAX,
  HERO_PHOTO_CREDIT_MAX,
  HERO_PHOTO_DEFAULT_ALT,
  HERO_PHOTO_MAX_SIZE_TEXT,
  HERO_PHOTO_MIN_WIDTH_TEXT,
  heroPhotoUrl,
} from '../../lib/hero-photo';
import { HERO_HEADING } from '../../lib/site';
import { useAdminResource } from './useAdminResource';

/**
 * #363: these two gates no longer travel through the whole-blob `PUT` —
 * the server preserves whatever is stored for them regardless of what this
 * form sends. Each toggle instead calls the audited compare-and-swap
 * transition directly, with the value the form loaded with as `expected`,
 * so a stale tab cannot revert a gate someone else already changed.
 *
 * Each field carries an `anchor` id, so the admin Overview links straight to
 * Official mode and Live voting (#743).
 */
const GATE_COPY: Record<
  SiteGateKey,
  { label: string; help: string; anchor: string }
> = {
  officialMode: {
    label: 'Official mode',
    anchor: 'official-mode',
    help: 'When off, the site presents as an unofficial resident-run hub: it shows a “not affiliated with the HOA” disclaimer and hides the dues and board features. Turn this on only if the HOA board formally adopts this site.',
  },
  liveVotingEnabled: {
    label: 'Live voting',
    anchor: 'live-voting',
    help: 'Enables homeowner election ballots and member-motion votes. Turning this off pauses every open vote without closing it or deleting received votes.',
  },
  lotRecordsEnabled: {
    label: 'Lot records',
    anchor: 'lot-records',
    help: 'Publishes each lot’s own private records — dues balances and violations — to the people who hold that lot, and opens the board’s data entry for them. Official mode must be on as well. Turn this on only once the records are loaded and checked: a homeowner reading their own balance is the point, and a wrong one is worse than none.',
  },
  tenantAccessEnabled: {
    label: 'Tenant access',
    anchor: 'tenant-access',
    help: 'Lets owners ask for accounts for their tenants, which the board approves, and lets approved tenants see the homeowner documents marked Tenant-Visible. Official mode must be on as well. Mark the documents tenants should see before turning this on: until then a tenant sees only the public site.',
  },
  onlinePaymentsEnabled: {
    label: 'Online payments',
    anchor: 'online-payments',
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
    <div className="admin-panel">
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
            id={GATE_COPY[key].anchor}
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

      <form
        className="panel-card"
        style={{ maxWidth: '620px' }}
        onSubmit={handleSave}
      >
        <div className="field">
          <label style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={site.heroPhotoMode}
              onChange={(e) =>
                setSite({ ...site, heroPhotoMode: e.target.checked })
              }
            />
            <span>Show the hero photo on the home page</span>
          </label>
          <p style={HELP_STYLE}>
            Shows the entrance-sign photo below in place of the seasonal
            picture, once one is uploaded. Turning this off keeps the photo.
          </p>
        </div>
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
      </form>

      <HeroPhotoCard
        photo={site.heroPhoto}
        busy={busy}
        run={run}
        reload={reload}
      />
    </div>
  );
}

const HELP_STYLE = {
  fontSize: '13px',
  color: 'var(--color-text-muted)',
  marginTop: '6px',
} as const;

interface HeroPhotoCardProps {
  photo: HeroPhoto | null;
  busy: boolean;
  run: (action: () => Promise<void>, successMsg: string) => Promise<void>;
  reload: () => Promise<void>;
}

/**
 * The home hero photo (#742): the stored photo, with its text editable and a
 * one-step removal, and an upload that replaces it. Each action posts to
 * `/api/admin/site/hero-photo` and reloads, so the card shows what is stored.
 */
function HeroPhotoCard({ photo, busy, run, reload }: HeroPhotoCardProps) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [alt, setAlt] = useState(HERO_PHOTO_DEFAULT_ALT);
  const [credit, setCredit] = useState('');
  const [permission, setPermission] = useState(false);
  const [storedAlt, setStoredAlt] = useState(photo?.alt ?? '');
  const [storedCredit, setStoredCredit] = useState(photo?.credit ?? '');
  const fileInput = useRef<HTMLInputElement>(null);

  // A different stored photo (an upload, a removal, a reload) resets the
  // fields that edit it.
  const [shownId, setShownId] = useState(photo?.id ?? null);
  if ((photo?.id ?? null) !== shownId) {
    setShownId(photo?.id ?? null);
    setStoredAlt(photo?.alt ?? '');
    setStoredCredit(photo?.credit ?? '');
  }

  function choose(next: File | null) {
    setFile(next);
    setPreview(null);
    if (!next) return;
    // A data: URL, which the admin CSP's img-src already allows.
    const reader = new FileReader();
    reader.onload = () =>
      setPreview(typeof reader.result === 'string' ? reader.result : null);
    reader.readAsDataURL(next);
  }

  function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    void run(async () => {
      await uploadHeroPhoto(file, alt, credit, permission);
      setFile(null);
      setPreview(null);
      setPermission(false);
      setCredit('');
      setAlt(HERO_PHOTO_DEFAULT_ALT);
      if (fileInput.current) fileInput.current.value = '';
      await reload();
    }, 'Hero photo uploaded.');
  }

  function handleSaveText(e: React.FormEvent) {
    e.preventDefault();
    if (!photo) return;
    void run(async () => {
      try {
        await saveHeroPhotoText(photo.id, storedAlt, storedCredit);
      } finally {
        await reload();
      }
    }, 'Hero photo text saved.');
  }

  function handleRemove() {
    if (!photo) return;
    void run(async () => {
      try {
        await removeHeroPhoto(photo.id);
      } finally {
        await reload();
      }
    }, 'Hero photo removed.');
  }

  return (
    <section
      className="panel-card"
      style={{ maxWidth: '620px', marginTop: '18px' }}
      aria-labelledby="hero-photo-heading"
    >
      <h2 id="hero-photo-heading" style={{ marginTop: 0 }}>
        Home hero photo
      </h2>
      {photo ? (
        <form onSubmit={handleSaveText}>
          <img
            src={heroPhotoUrl(photo.id, 400, 'webp')}
            alt={photo.alt}
            width={400}
            style={{ maxWidth: '100%', height: 'auto', borderRadius: '14px' }}
          />
          <div className="field">
            <label htmlFor="hero-photo-stored-alt">
              Alt text for the current photo
            </label>
            <input
              id="hero-photo-stored-alt"
              type="text"
              required
              maxLength={HERO_PHOTO_ALT_MAX}
              value={storedAlt}
              onChange={(e) => setStoredAlt(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="hero-photo-stored-credit">
              Credit for the current photo (optional)
            </label>
            <input
              id="hero-photo-stored-credit"
              type="text"
              maxLength={HERO_PHOTO_CREDIT_MAX}
              value={storedCredit}
              onChange={(e) => setStoredCredit(e.target.value)}
            />
          </div>
          <div className="btn-row">
            <button className="btn btn--small" type="submit" disabled={busy}>
              Save photo text
            </button>
            <button
              className="btn btn--small btn--danger"
              type="button"
              disabled={busy}
              onClick={handleRemove}
            >
              Remove hero photo
            </button>
          </div>
        </form>
      ) : (
        <p style={HELP_STYLE}>
          No photo is uploaded, so the home page shows the seasonal picture.
        </p>
      )}

      <form onSubmit={handleUpload} style={{ marginTop: '18px' }}>
        <h3 style={{ margin: 0 }}>
          {photo ? 'Replace the photo' : 'Upload a photo'}
        </h3>
        <p style={HELP_STYLE}>
          A JPEG, PNG, WebP or HEIC photo of the entrance sign, at most{' '}
          {HERO_PHOTO_MAX_SIZE_TEXT} and at least {HERO_PHOTO_MIN_WIDTH_TEXT}{' '}
          pixels wide. The site keeps resized copies with location and camera
          data removed, never the original.
        </p>
        <div className="field">
          <label htmlFor="hero-photo-file">Photo</label>
          <input
            id="hero-photo-file"
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,.heic"
            onChange={(e) => choose(e.target.files?.[0] ?? null)}
          />
        </div>
        {preview && (
          <img
            src={preview}
            alt={alt.trim() || 'The chosen upload'}
            style={{ maxWidth: '100%', height: 'auto', borderRadius: '14px' }}
            onError={() => setPreview(null)}
          />
        )}
        <div className="field">
          <label htmlFor="hero-photo-alt">Alt text</label>
          <input
            id="hero-photo-alt"
            type="text"
            required
            maxLength={HERO_PHOTO_ALT_MAX}
            value={alt}
            onChange={(e) => setAlt(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="hero-photo-credit">
            Photo credit (optional): the photographer’s name
          </label>
          <input
            id="hero-photo-credit"
            type="text"
            maxLength={HERO_PHOTO_CREDIT_MAX}
            value={credit}
            onChange={(e) => setCredit(e.target.value)}
          />
        </div>
        <div className="field">
          <label style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={permission}
              onChange={(e) => setPermission(e.target.checked)}
            />
            <span>
              I have the photographer’s permission to show this photo, and to
              credit them as above.
            </span>
          </label>
        </div>
        <div className="btn-row">
          <button
            className="btn btn--small"
            type="submit"
            disabled={busy || !file || !permission}
          >
            Upload photo
          </button>
        </div>
      </form>
    </section>
  );
}
