import { useState } from 'react';
import { authClient } from '../../lib/auth-client';
import { useAuth } from './useAuth';
import Login from './Login';
import AnnouncementsManager from './AnnouncementsManager';
import DocumentsManager from './DocumentsManager';
import DuplicatesManager from './DuplicatesManager';
import DuesManager from './DuesManager';
import SiteManager from './SiteManager';
import RosterAdminPanel from './RosterAdminPanel';
import BoardServicePanel from './BoardServicePanel';
import AccessPanel from './AccessPanel';
import ReviewPanel from './ReviewPanel';
import CompliancePanel from './CompliancePanel';
import TenantsPanel from './TenantsPanel';
import BoardAccessManager from './BoardAccessManager';
import MeetingsManager from './MeetingsManager';
import ResolutionsManager from './ResolutionsManager';
import ElectionsManager from './ElectionsManager';
import ProxiesManager from './ProxiesManager';
import LotViolationsManager from './LotViolationsManager';
import DuesLedgerManager from './DuesLedgerManager';
import PaymentsManager from './PaymentsManager';
import AssistantChat from './AssistantChat';
import ReportsManager from './ReportsManager';
import DriveConnectionCard, { DriveStatusLine } from './DriveConnectionCard';

const SECTIONS = [
  {
    key: 'announcements',
    label: 'Announcements',
    render: () => <AnnouncementsManager />,
  },
  {
    key: 'documents',
    label: 'Documents',
    render: () => (
      <>
        <DriveStatusLine />
        <DocumentsManager />
      </>
    ),
  },
  { key: 'assistant', label: 'Assistant', render: () => <AssistantChat /> },
  { key: 'reports', label: 'Reports', render: () => <ReportsManager /> },
  {
    key: 'duplicates',
    label: 'Duplicates',
    render: () => <DuplicatesManager />,
  },
  // ADR 0022 phase 3e (#221): the five writable surfaces over the party
  // roster, per #205's taxonomy. They replace the phase-2 read-only preview;
  // in production their writes stay held by the operator write freeze until
  // the flip's authoritative backfill has run (#222 owns the sequencing).
  {
    key: 'party-roster',
    label: 'Roster',
    render: () => <RosterAdminPanel />,
  },
  {
    key: 'board-service',
    label: 'Board',
    render: () => <BoardServicePanel />,
  },
  {
    // ADR 0028 (#294): tenancies, which grant read access only and never
    // Lot Authority, so they sit beside the roster rather than inside it.
    key: 'tenants',
    label: 'Tenants',
    render: () => <TenantsPanel />,
  },
  { key: 'access', label: 'Access', render: () => <AccessPanel /> },
  { key: 'review', label: 'Review', render: () => <ReviewPanel /> },
  {
    key: 'compliance',
    label: 'Compliance',
    render: () => <CompliancePanel />,
  },
  {
    key: 'meetings',
    label: 'Meetings',
    render: () => <MeetingsManager />,
  },
  {
    key: 'resolutions',
    label: 'Resolutions',
    render: () => <ResolutionsManager />,
  },
  {
    key: 'elections',
    label: 'Elections',
    render: () => <ElectionsManager />,
  },
  {
    key: 'proxies',
    label: 'Proxies',
    render: () => <ProxiesManager />,
  },
  {
    // Board handoff uses the same Access Grant builders as the Access panel.
    key: 'board',
    label: 'Board access',
    render: () => <BoardAccessManager />,
  },
  {
    // ADR 0024 (#291): records belonging to ONE lot rather than to the
    // association. The panel explains itself and offers nothing while the
    // `lotRecordsEnabled` gate is off, which is its default.
    key: 'lot-records',
    label: 'Lot records',
    render: () => <LotViolationsManager />,
  },
  {
    // ADR 0025 (#295): what each lot owes and has paid. Separate from the
    // `Dues` tab above, which is the public description of dues amounts and
    // payment options — this one is the record.
    key: 'dues-ledger',
    label: 'Dues ledger',
    render: () => <DuesLedgerManager />,
  },
  {
    // ADR 0025 (#545): online payments, the provider's facts about each, and
    // the exceptions they leave for the board. Beside the ledger they credit;
    // it explains itself while no payment provider is configured.
    key: 'payments',
    label: 'Payments',
    render: () => <PaymentsManager />,
  },
  { key: 'dues', label: 'Dues', render: () => <DuesManager /> },
  {
    key: 'site',
    label: 'Site Settings',
    render: () => (
      <>
        <SiteManager />
        <DriveConnectionCard />
      </>
    ),
  },
] as const;

type SectionKey = (typeof SECTIONS)[number]['key'];

/**
 * The section to open first. Google's redirect back from connecting Drive
 * (`?drive=<outcome>`) and the Documents panel's "Manage" link
 * (`?section=site`) both land on Site Settings, where the Drive card lives.
 */
function initialSection(): SectionKey {
  const params = new URLSearchParams(window.location.search);
  if (params.has('drive')) return 'site';
  const asked = params.get('section');
  return SECTIONS.some((s) => s.key === asked)
    ? (asked as SectionKey)
    : 'announcements';
}

/** A centered card on the full-screen navy field (login / status screens). */
function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin-login">
      <span
        className="admin-login__plat admin-login__plat--a"
        aria-hidden="true"
      />
      <span
        className="admin-login__plat admin-login__plat--b"
        aria-hidden="true"
      />
      <div className="admin-login__inner">{children}</div>
    </div>
  );
}

export default function AdminApp() {
  const { loading, user, isAdmin } = useAuth();
  const [section, setSection] =
    useState<(typeof SECTIONS)[number]['key']>(initialSection);

  if (loading) {
    return (
      <AuthShell>
        <p
          className="loading"
          style={{ color: 'var(--color-on-primary)', textAlign: 'center' }}
        >
          Loading…
        </p>
      </AuthShell>
    );
  }

  if (!user) return <Login />;

  if (!isAdmin) {
    return (
      <AuthShell>
        <div className="admin-login__card">
          <h1>Not authorized</h1>
          <p>
            You're signed in as <strong>{user.email as string}</strong>, but
            this account isn't on the board admin list. Ask the site
            administrator to add your account, then sign in again.
          </p>
          <button
            className="btn btn--outline"
            style={{ width: '100%', marginTop: '4px' }}
            onClick={() => authClient.signOut()}
          >
            Sign out
          </button>
        </div>
      </AuthShell>
    );
  }

  const active = SECTIONS.find((s) => s.key === section) ?? SECTIONS[0];

  return (
    <div className="admin-shell">
      <h1 className="sr-only">Site Admin</h1>
      <aside className="admin-side">
        <div className="admin-side__brand">
          <span className="mark mark--lg mark--inverse" aria-hidden="true">
            <i></i>
          </span>
          <span className="admin-side__brandtext">
            Ashebrook
            <br />
            <span>Admin</span>
          </span>
        </div>
        <div className="admin-side__label">Manage</div>
        {SECTIONS.map((s) => (
          <button
            key={s.key}
            className={`admin-navbtn${s.key === section ? ' active' : ''}`}
            onClick={() => setSection(s.key)}
          >
            <span>{s.label}</span>
          </button>
        ))}
        <div className="admin-side__foot">
          <div className="lbl">Signed in as</div>
          <div className="who">{user.email as string}</div>
          <div className="acts">
            <a href="/">View site</a>
            <button onClick={() => authClient.signOut()}>Log out</button>
          </div>
        </div>
      </aside>

      <main className="admin-main">{active.render()}</main>
    </div>
  );
}
