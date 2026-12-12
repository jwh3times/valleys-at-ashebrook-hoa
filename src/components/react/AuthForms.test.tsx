import { afterEach, describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

/**
 * Account enumeration is the thing these forms must not do.
 *
 * Better Auth answers `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL` (422) for a taken
 * address and `EMAIL_NOT_VERIFIED` (403) for an existing-but-unverified account
 * versus 401 for anything else. Echoing those told an anonymous visitor which
 * addresses have accounts here — on a roster-backed neighbourhood site, that is
 * a membership disclosure. Every outcome must read identically.
 */

const auth = vi.hoisted(() => ({
  signUp: { email: vi.fn() },
  signIn: { email: vi.fn() },
  sendVerificationEmail: vi.fn(),
  requestPasswordReset: vi.fn(),
}));

vi.mock('../../lib/auth-client', () => ({ authClient: auth }));

import { RegisterForm, LoginForm } from './AuthForms';

beforeEach(() => {
  vi.clearAllMocks();
  auth.sendVerificationEmail.mockResolvedValue({ error: null });
});

// Each field is set in one change, not typed: no test here checks the typed
// text, and typing about 50 keys per form made these the slowest tests in the
// suite, timing out in a full local run under load (#485, #518).
async function fillAndSubmit(button: string, fields: [string, string][]) {
  for (const [label, value] of fields) {
    fireEvent.change(screen.getByLabelText(label), {
      target: { value },
    });
  }
  await userEvent.setup().click(screen.getByRole('button', { name: button }));
}

const SIGN_UP_FIELDS: [string, string][] = [
  ['Name', 'A Neighbour'],
  ['Email', 'someone@example.test'],
  ['Password', 'a-long-enough-password'],
];

describe('RegisterForm', () => {
  it('says the same thing for a new address and a taken one', async () => {
    auth.signUp.email.mockResolvedValue({ error: null });
    const { unmount } = render(<RegisterForm />);
    await fillAndSubmit('Create account', SIGN_UP_FIELDS);
    const onSuccess = (await screen.findByText(/Check your email/i))
      .textContent;
    unmount();

    auth.signUp.email.mockResolvedValue({
      error: {
        code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
        message: 'User already exists. Use another email.',
        status: 422,
      },
    });
    render(<RegisterForm />);
    await fillAndSubmit('Create account', SIGN_UP_FIELDS);
    const onTaken = (await screen.findByText(/Check your email/i)).textContent;

    expect(onTaken).toBe(onSuccess);
    expect(screen.queryByText(/already exists/i)).toBeNull();
  });

  it('resends verification for a taken address, so the message is true', async () => {
    auth.signUp.email.mockResolvedValue({
      error: { code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', status: 422 },
    });
    render(<RegisterForm />);
    await fillAndSubmit('Create account', SIGN_UP_FIELDS);
    await screen.findByText(/Check your email/i);
    expect(auth.sendVerificationEmail).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'someone@example.test' }),
    );
  });

  it('shows the same message even when the resend itself fails', async () => {
    auth.signUp.email.mockResolvedValue({
      error: { code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', status: 422 },
    });
    auth.sendVerificationEmail.mockRejectedValue(new Error('smtp down'));
    render(<RegisterForm />);
    await fillAndSubmit('Create account', SIGN_UP_FIELDS);
    expect(await screen.findByText(/Check your email/i)).toBeTruthy();
  });
});

describe('LoginForm', () => {
  const LOGIN_FIELDS: [string, string][] = [
    ['Email', 'someone@example.test'],
    ['Password', 'a-long-enough-password'],
  ];

  it('says the same thing for bad credentials and an unverified account', async () => {
    auth.signIn.email.mockResolvedValue({
      error: { code: 'INVALID_EMAIL_OR_PASSWORD', status: 401 },
    });
    const { unmount } = render(<LoginForm />);
    await fillAndSubmit('Sign in', LOGIN_FIELDS);
    const onBadPassword = (await screen.findByText(/could not sign you in/i))
      .textContent;
    unmount();

    auth.signIn.email.mockResolvedValue({
      error: {
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Email not verified',
        status: 403,
      },
    });
    render(<LoginForm />);
    await fillAndSubmit('Sign in', LOGIN_FIELDS);
    const onUnverified = (await screen.findByText(/could not sign you in/i))
      .textContent;

    expect(onUnverified).toBe(onBadPassword);
    expect(screen.queryByText(/not verified/i)).toBeNull();
  });
});

// #294 slice 4: a tenant who follows an invitation link while signed out is
// sent to sign in or register with the link as `next`. Only an invitation
// link is honoured, so `next` can never become an open redirect.
describe('returning to a tenant invitation', () => {
  const TOKEN = 'Ab3_-'.repeat(8) + 'xyz';
  const INVITE = `/tenant-invite?token=${TOKEN}`;
  const realLocation = window.location;
  const assign = vi.fn();

  function arriveWith(next: string) {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { assign, search: `?next=${encodeURIComponent(next)}` },
    });
  }

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: realLocation,
    });
  });

  const LOGIN_FIELDS: [string, string][] = [
    ['Email', 'someone@example.test'],
    ['Password', 'a-long-enough-password'],
  ];

  it('goes back to the invitation after signing in', async () => {
    arriveWith(INVITE);
    auth.signIn.email.mockResolvedValue({ error: null });
    render(<LoginForm />);
    await fillAndSubmit('Sign in', LOGIN_FIELDS);
    await waitFor(() => expect(assign).toHaveBeenCalledWith(INVITE));
  });

  it('goes back to the admin page that sent a board admin to sign in', async () => {
    arriveWith('/admin/documents?new');
    auth.signIn.email.mockResolvedValue({ error: null });
    render(<LoginForm />);
    await fillAndSubmit('Sign in', LOGIN_FIELDS);
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith('/admin/documents?new'),
    );
  });

  // One test per value, so each reports on its own.
  it.each([
    `//evil.example${INVITE}`,
    `https://evil.example${INVITE}`,
    '//evil.example/admin',
    '/administrators',
    `${INVITE}&extra=1`,
    '/tenant-invite?token=short',
  ])('goes home for next=%s', async (next) => {
    arriveWith(next);
    auth.signIn.email.mockResolvedValue({ error: null });
    render(<LoginForm />);
    await fillAndSubmit('Sign in', LOGIN_FIELDS);
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/'));
  });

  it('sends the verification link back to the invitation on registering', async () => {
    arriveWith(INVITE);
    auth.signUp.email.mockResolvedValue({ error: null });
    render(<RegisterForm />);
    await fillAndSubmit('Create account', SIGN_UP_FIELDS);
    await screen.findByText(/check your email/i);
    expect(auth.signUp.email).toHaveBeenCalledWith(
      expect.objectContaining({ callbackURL: INVITE }),
    );
  });
});
