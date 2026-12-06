import { useCallback, useEffect, useRef, useState } from 'react';
import Alert from '../ui/Alert';
import {
  fetchMyProxies,
  grantProxy,
  revokeProxy,
  lookupLotPersons,
} from '../../lib/member';
import type { LotPersonLookupResult } from '../../lib/member';
import type {
  MemberLot,
  MemberProxyDetail,
  MemberProxyLists,
  UpcomingOccasion,
} from '../../lib/types';

interface Props {
  lots: MemberLot[];
  occasions: UpcomingOccasion[];
}

const emptyForm = {
  propertyId: '',
  grantorPersonId: '',
  occasionKey: '', // `${kind}:${id}` — one select for both occasion kinds
  holderAddress: '',
  holderPersonId: '',
};

export default function ProxyManager({ lots, occasions }: Props) {
  const [lists, setLists] = useState<MemberProxyLists>({
    granted: [],
    held: [],
  });
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(() => ({
    ...emptyForm,
    propertyId: lots.length === 1 ? lots[0].id : '',
    grantorPersonId:
      lots.length === 1 && lots[0].persons.length === 1
        ? lots[0].persons[0].id
        : '',
  }));
  const [holderResult, setHolderResult] =
    useState<LotPersonLookupResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const lookupRequestId = useRef(0);

  // Never throws — a failed load is recorded in loadError rather than
  // propagated, so callers (mount effect, post-grant/revoke refresh) don't
  // need their own try/catch around it and a reload failure can't be
  // mistaken for the grant/revoke action itself failing.
  //
  // `isStale` lets a caller discard a response it no longer wants. The mount
  // effect passes one so a load that resolves after unmount (or after
  // StrictMode's second mount) writes nothing; the grant/revoke callers are
  // driven by a live interaction and pass nothing.
  //
  // useCallback so the mount effect below can declare it as a dependency
  // without re-running on every render.
  const reload = useCallback(async (isStale: () => boolean = () => false) => {
    try {
      const next = await fetchMyProxies();
      if (isStale()) return;
      setLists(next);
      setLoadError(null);
    } catch {
      if (isStale()) return;
      setLoadError(
        "Couldn't load your proxies — reload the page to try again.",
      );
    } finally {
      if (!isStale()) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // React's documented mount-fetch shape: the load is started from a
    // function declared inside the effect and guarded by `ignore`, which the
    // cleanup flips so a late response can't write state.
    let ignore = false;
    async function loadOnMount() {
      await reload(() => ignore);
    }
    void loadOnMount();
    return () => {
      ignore = true;
    };
  }, [reload]);

  const grantorOptions =
    lots.find((l) => l.id === form.propertyId)?.persons ?? [];
  const holderSelectionIsCurrent =
    holderResult?.persons.some((p) => p.id === form.holderPersonId) ?? false;

  async function runLookup() {
    const requestId = ++lookupRequestId.current;
    const holderAddress = form.holderAddress;
    setBusy(true);
    setMsg(null);
    try {
      const result = await lookupLotPersons(holderAddress);
      if (requestId !== lookupRequestId.current) return;
      setHolderResult(result);
      setForm((f) => ({
        ...f,
        holderPersonId: result.persons.length === 1 ? result.persons[0].id : '',
      }));
    } catch (e) {
      if (requestId !== lookupRequestId.current) return;
      setHolderResult(null);
      setForm((f) => ({ ...f, holderPersonId: '' }));
      setMsg(e instanceof Error ? e.message : 'Lookup failed');
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!holderResult?.persons.some((p) => p.id === form.holderPersonId)) {
      setMsg('Find and choose a proxy holder before granting.');
      return;
    }
    const [kind, occasionId] = form.occasionKey.split(':');
    setBusy(true);
    setMsg(null);
    try {
      await grantProxy({
        propertyId: form.propertyId,
        grantorPersonId: form.grantorPersonId,
        holderPersonId: form.holderPersonId,
        meetingId: kind === 'meeting' ? occasionId : null,
        electionId: kind === 'election' ? occasionId : null,
      });
      setForm((f) => ({ ...emptyForm, propertyId: f.propertyId }));
      setHolderResult(null);
      setMsg('Proxy granted.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Grant failed');
      setBusy(false);
      return;
    }
    // Outside the try: a reload failure (recorded via loadError inside
    // reload()) must never overwrite the "Proxy granted." success message.
    await reload();
    setBusy(false);
  }

  async function revoke(px: MemberProxyDetail) {
    if (!window.confirm(`Revoke the proxy for ${px.address}?`)) return;
    setBusy(true);
    setMsg(null);
    try {
      await revokeProxy(px.id);
      setMsg('Proxy revoked.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Revoke failed');
      setBusy(false);
      return;
    }
    // Outside the try: same reasoning as submit() above.
    await reload();
    setBusy(false);
  }

  return (
    <>
      {msg && (
        <Alert tone={/granted\.|revoked\./.test(msg) ? 'success' : 'danger'}>
          {msg}
        </Alert>
      )}

      <form className="dashboard-card" onSubmit={submit}>
        <h2 className="dashboard-card__title">Grant a proxy</h2>
        {occasions.length === 0 ? (
          <p className="dashboard-card__text">
            There are no upcoming meetings or elections to grant a proxy for
            right now.
          </p>
        ) : (
          <>
            <div className="dashboard-card__fields">
              <div className="field">
                <label htmlFor="pm-lot">Your lot</label>
                <select
                  id="pm-lot"
                  value={form.propertyId}
                  required
                  onChange={(e) =>
                    setForm({
                      ...form,
                      propertyId: e.target.value,
                      grantorPersonId: '',
                    })
                  }
                >
                  <option value="">— choose —</option>
                  {lots.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.address}
                      {l.unit ? ` ${l.unit}` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="pm-grantor">You are</label>
                <select
                  id="pm-grantor"
                  value={form.grantorPersonId}
                  required
                  disabled={!form.propertyId}
                  onChange={(e) =>
                    setForm({ ...form, grantorPersonId: e.target.value })
                  }
                >
                  <option value="">— choose your name —</option>
                  {grantorOptions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="pm-occasion">Occasion</label>
                <select
                  id="pm-occasion"
                  value={form.occasionKey}
                  required
                  onChange={(e) =>
                    setForm({ ...form, occasionKey: e.target.value })
                  }
                >
                  <option value="">— choose —</option>
                  {occasions.map((o) => (
                    <option
                      key={`${o.kind}:${o.id}`}
                      value={`${o.kind}:${o.id}`}
                    >
                      {o.date} — {o.title}
                      {o.kind === 'election' ? ' (election)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field dashboard-card__wide">
                {/* &#39; renders a plain apostrophe, so getByLabelText("Holder's
                    street address") in the tests matches exactly (a &rsquo; here
                    would be U+2019 and silently break the accessible-name match). */}
                <label htmlFor="pm-holder-address">
                  Holder&#39;s street address
                </label>
                <div className="dashboard-card__inline">
                  <input
                    id="pm-holder-address"
                    type="text"
                    value={form.holderAddress}
                    onChange={(e) => {
                      lookupRequestId.current += 1;
                      setHolderResult(null);
                      setForm((f) => ({
                        ...f,
                        holderAddress: e.target.value,
                        holderPersonId: '',
                      }));
                    }}
                  />
                  <button
                    className="btn btn--small btn--secondary"
                    type="button"
                    disabled={busy || form.holderAddress.trim() === ''}
                    onClick={runLookup}
                  >
                    Find owner
                  </button>
                </div>
              </div>
              {holderResult && (
                <div className="field">
                  <label htmlFor="pm-holder">Proxy holder</label>
                  <select
                    id="pm-holder"
                    value={form.holderPersonId}
                    required
                    onChange={(e) =>
                      setForm({ ...form, holderPersonId: e.target.value })
                    }
                  >
                    <option value="">— choose —</option>
                    {holderResult.persons.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.fullName} — {holderResult.address}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div className="dashboard-card__actions">
              <button
                className="btn"
                type="submit"
                disabled={busy || !holderSelectionIsCurrent}
              >
                {busy ? 'Working…' : 'Grant proxy'}
              </button>
            </div>
          </>
        )}
      </form>

      <section className="dashboard-card" aria-labelledby="pm-granted">
        <h2 id="pm-granted" className="dashboard-card__title">
          Proxies you have granted
        </h2>
        {loading ? (
          <p className="dashboard-card__text">Loading…</p>
        ) : loadError ? (
          <Alert tone="danger">{loadError}</Alert>
        ) : lists.granted.length === 0 ? (
          <p className="dashboard-card__text">No proxies granted.</p>
        ) : (
          <table className="data-table data-table--stack">
            <thead>
              <tr>
                <th scope="col">Lot</th>
                <th scope="col">Granted by</th>
                <th scope="col">Holder</th>
                <th scope="col">Occasion</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {lists.granted.map((px) => (
                <tr key={px.id}>
                  <th scope="row" className="data-table__title">
                    {px.address}
                  </th>
                  <td>
                    <span className="data-table__label">Granted by</span>{' '}
                    {px.grantorName}
                  </td>
                  <td>
                    <span className="data-table__label">Holder</span>{' '}
                    {px.holderName}
                  </td>
                  <td>
                    <span className="data-table__label">Occasion</span>{' '}
                    {occasionOf(px)}
                  </td>
                  <td className="data-table__actions">
                    <button
                      className="btn btn--small btn--secondary"
                      type="button"
                      disabled={busy}
                      aria-label={`Revoke proxy: ${px.address}${
                        px.occasionTitle ? `, ${px.occasionTitle}` : ''
                      }`}
                      onClick={() => revoke(px)}
                    >
                      Revoke
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="dashboard-card" aria-labelledby="pm-held">
        <h2 id="pm-held" className="dashboard-card__title">
          Proxies you hold
        </h2>
        {loading ? (
          <p className="dashboard-card__text">Loading…</p>
        ) : loadError ? (
          <Alert tone="danger">{loadError}</Alert>
        ) : lists.held.length === 0 ? (
          <p className="dashboard-card__text">
            You are not holding any proxies.
          </p>
        ) : (
          <table className="data-table data-table--stack">
            <thead>
              <tr>
                <th scope="col">Lot</th>
                <th scope="col">Granted by</th>
                <th scope="col">Occasion</th>
              </tr>
            </thead>
            <tbody>
              {lists.held.map((px) => (
                <tr key={px.id}>
                  <th scope="row" className="data-table__title">
                    {px.address}
                  </th>
                  <td>
                    <span className="data-table__label">Granted by</span>{' '}
                    {px.grantorName}
                  </td>
                  <td>
                    <span className="data-table__label">Occasion</span>{' '}
                    {occasionOf(px)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}

/** The occasion a proxy is for, as its row reads it. */
function occasionOf(px: MemberProxyDetail): string {
  return px.occasionTitle ? `${px.occasionDate} — ${px.occasionTitle}` : '—';
}
