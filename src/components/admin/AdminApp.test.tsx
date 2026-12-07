import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('./useAuth', () => ({ useAuth: vi.fn() }));
vi.mock('../../lib/auth-client', () => ({
  authClient: {
    signOut: vi.fn().mockResolvedValue({}),
    signIn: { email: vi.fn().mockResolvedValue({ data: null, error: null }) },
    requestPasswordReset: vi
      .fn()
      .mockResolvedValue({ data: null, error: null }),
    useSession: vi.fn().mockReturnValue({ data: null, isPending: false }),
  },
}));
// Keep the manager tabs from making real API calls on mount.
vi.mock('../../lib/content', async (orig) => ({
  ...(await orig<typeof import('../../lib/content')>()),
  fetchDocuments: vi.fn().mockResolvedValue([]),
}));
vi.mock('../../lib/admin', async (orig) => ({
  ...(await orig<typeof import('../../lib/admin')>()),
  fetchAdminAnnouncements: vi.fn().mockResolvedValue([]),
}));

vi.mock('../../lib/drive', async (orig) => ({
  ...(await orig<typeof import('../../lib/drive')>()),
  fetchDriveStatus: vi.fn().mockResolvedValue(null),
}));

import AdminApp from './AdminApp';
import { useAuth } from './useAuth';

const fakeUser = { email: 'board@example.com', uid: 'abc' };

describe('AdminApp', () => {
  beforeEach(() => vi.mocked(useAuth).mockReset());

  it('shows a loading state while auth resolves', () => {
    vi.mocked(useAuth).mockReturnValue({
      loading: true,
      user: null,
      isAdmin: false,
    });
    render(<AdminApp />);
    expect(screen.getByText(/Loading/i)).toBeInTheDocument();
  });

  it('shows the login screen when signed out', () => {
    vi.mocked(useAuth).mockReturnValue({
      loading: false,
      user: null,
      isAdmin: false,
    });
    render(<AdminApp />);
    expect(
      screen.getByRole('heading', { name: /board login/i }),
    ).toBeInTheDocument();
  });

  it('blocks signed-in users who are not board admins', () => {
    vi.mocked(useAuth).mockReturnValue({
      loading: false,
      user: fakeUser,
      isAdmin: false,
    });
    render(<AdminApp />);
    expect(
      screen.getByRole('heading', { name: /not authorized/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('board@example.com')).toBeInTheDocument();
  });

  it('renders the admin dashboard with tabs for board admins', async () => {
    vi.mocked(useAuth).mockReturnValue({
      loading: false,
      user: fakeUser,
      isAdmin: true,
    });
    render(<AdminApp />);
    expect(
      screen.getByRole('heading', { name: /site admin/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Documents' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dues' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Site Settings' }),
    ).toBeInTheDocument();
    // Flush the announcements manager's initial load.
    expect(await screen.findByText('None yet.')).toBeInTheDocument();
  });

  it('offers a Meetings tab', () => {
    vi.mocked(useAuth).mockReturnValue({
      loading: false,
      user: fakeUser,
      isAdmin: true,
    });
    render(<AdminApp />);
    expect(
      screen.getByRole('button', { name: 'Meetings' }),
    ).toBeInTheDocument();
  });

  it('offers a Lot records tab', () => {
    vi.mocked(useAuth).mockReturnValue({
      loading: false,
      user: fakeUser,
      isAdmin: true,
    });
    render(<AdminApp />);
    expect(
      screen.getByRole('button', { name: 'Lot records' }),
    ).toBeInTheDocument();
  });

  it('offers a Dues ledger tab', () => {
    vi.mocked(useAuth).mockReturnValue({
      loading: false,
      user: fakeUser,
      isAdmin: true,
    });
    render(<AdminApp />);
    expect(
      screen.getByRole('button', { name: 'Dues ledger' }),
    ).toBeInTheDocument();
  });

  it('offers a Payments tab beside the Dues ledger', () => {
    vi.mocked(useAuth).mockReturnValue({
      loading: false,
      user: fakeUser,
      isAdmin: true,
    });
    render(<AdminApp />);
    const tabs = screen.getAllByRole('button').map((b) => b.textContent);
    expect(tabs.indexOf('Payments')).toBe(tabs.indexOf('Dues ledger') + 1);
  });

  it('offers a Resolutions tab', () => {
    vi.mocked(useAuth).mockReturnValue({
      loading: false,
      user: fakeUser,
      isAdmin: true,
    });
    render(<AdminApp />);
    expect(
      screen.getByRole('button', { name: 'Resolutions' }),
    ).toBeInTheDocument();
  });

  it('offers an Elections tab', () => {
    vi.mocked(useAuth).mockReturnValue({
      loading: false,
      user: fakeUser,
      isAdmin: true,
    });
    render(<AdminApp />);
    expect(
      screen.getByRole('button', { name: 'Elections' }),
    ).toBeInTheDocument();
  });

  it('offers a legacy Board access tab', () => {
    // #218 retired the separate "The Board" roster panel (BoardPanel), which
    // read/wrote the legacy board_people/board_terms tables through the now-
    // removed /api/admin/board-people and /api/admin/board-terms routes.
    // Board access (sign-in rank) is unaffected and still gets its own tab,
    // relabeled "(legacy)" by phase 3e when the Access panel arrived.
    vi.mocked(useAuth).mockReturnValue({
      loading: false,
      user: fakeUser,
      isAdmin: true,
    });
    render(<AdminApp />);
    expect(
      screen.getByRole('button', { name: 'Board access' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'The Board' }),
    ).not.toBeInTheDocument();
  });

  it('offers the five ADR 0022 phase-3e panels and retires the preview', () => {
    vi.mocked(useAuth).mockReturnValue({
      loading: false,
      user: fakeUser,
      isAdmin: true,
    });
    render(<AdminApp />);
    for (const label of [
      'Roster',
      'Board',
      'Tenants',
      'Access',
      'Review',
      'Compliance',
    ]) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
    // The legacy homes+owners editor is deleted (#212); its lot writes live
    // on the Roster panel…
    expect(
      screen.queryByRole('button', { name: 'Homes & owners (legacy)' }),
    ).not.toBeInTheDocument();
    // …and the phase-2 read-only preview tab is gone.
    expect(
      screen.queryByRole('button', { name: 'New roster (preview)' }),
    ).not.toBeInTheDocument();
  });

  it.each(['/admin?drive=connected', '/admin?section=site'])(
    'opens Site Settings for %s, where the Google Drive card lives',
    (url) => {
      window.history.replaceState(null, '', url);
      vi.mocked(useAuth).mockReturnValue({
        loading: false,
        user: fakeUser,
        isAdmin: true,
      });
      render(<AdminApp />);
      expect(screen.getByRole('button', { name: 'Site Settings' })).toHaveClass(
        'active',
      );
      window.history.replaceState(null, '', '/');
    },
  );
});
