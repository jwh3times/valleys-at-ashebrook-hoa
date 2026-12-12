import { useState } from 'react';
import { authClient } from '../../lib/auth-client';
import {
  invitationReturnPath,
  returnPathAfterSignIn,
} from '../../lib/return-path';
import Alert from '../ui/Alert';

/**
 * Individual Google sign-in (#415). Google is an optional way into a
 * personal site Account — it grants no homeowner or board access by itself,
 * which still follows Person Verification and the roster.
 */

/**
 * The login page's copy for a failed Google redirect. Better Auth sends the
 * browser back to `/login?error=<code>`; every code gets the site's own words.
 *
 * `account_not_linked` does say an Account uses the address. That is not the
 * enumeration the password form guards against: the server refuses every
 * identity whose email Google has not verified before looking anything up
 * (`unable_to_get_user_info`, whatever the address), so only the address's
 * Google-verified owner can reach it.
 */
export function googleSignInError(code: string): string {
  switch (code) {
    case 'access_denied':
      return 'Google sign-in was cancelled. Try again, or sign in with your email and password.';
    case 'account_not_linked':
      return 'An account on this site already uses that email address. Sign in with your email and password, then connect Google from your Account page.';
    case 'unable_to_get_user_info':
      return 'We could not sign you in with Google. Google must show a verified email address for that Google account.';
    default:
      return 'We could not sign you in with Google. Please try again.';
  }
}

/** The Account page's copy for a failed connect (`/account?error=<code>`). */
export function googleLinkError(code: string): string {
  switch (code) {
    case 'access_denied':
      return 'Connecting Google was cancelled.';
    case 'email_does_not_match':
      return 'That Google account uses a different email address. Connect the Google account that uses the same email address as this account.';
    case 'account_already_linked_to_different_user':
      return 'That Google account is already connected to a different account on this site.';
    case 'unable_to_get_user_info':
      return 'Google did not show a verified email address for that Google account, so it could not be connected.';
    case 'SESSION_NOT_FRESH':
      return 'For your security, sign out and sign in again, then retry.';
    default:
      return 'Could not connect Google. Please try again.';
  }
}

export function GoogleSignInButton({ label }: { label: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onClick() {
    setError('');
    setBusy(true);
    try {
      // On success the client navigates to Google; this page does not return.
      // An invited tenant comes back to the invitation either way (#294). A
      // board admin sent here from an admin page goes back to it (#743); a
      // new account holds no board access, so it goes on to verify.
      const invitation = invitationReturnPath(window.location.search);
      const result = await authClient.signIn.social({
        provider: 'google',
        callbackURL: returnPathAfterSignIn(window.location.search),
        newUserCallbackURL: invitation ?? '/verify-property',
        errorCallbackURL: '/login',
      });
      if (result.error) {
        setError(googleSignInError(''));
        setBusy(false);
      }
    } catch {
      setError(googleSignInError(''));
      setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" onClick={onClick} disabled={busy}>
        {label}
      </button>
      {error && <Alert tone="danger">{error}</Alert>}
    </div>
  );
}

export interface SignInMethod {
  /** Better Auth's account row ID — what `/unlink-account` takes. */
  id: string;
  providerId: string;
}

/**
 * The Account page's sign-in methods: connect or disconnect Google, and a
 * password-setup link for an Account that has only Google. Better Auth
 * refuses to remove the last method; the page says so before it is asked.
 */
export function SignInMethods({
  googleEnabled,
  email,
  methods: initialMethods,
  errorCode = '',
}: {
  googleEnabled: boolean;
  email: string;
  methods: SignInMethod[];
  /**
   * The `error` a failed Google connect sends back (`/account?error=<code>`),
   * read by the page on the server so the island renders the same there and
   * in the browser (#725).
   */
  errorCode?: string;
}) {
  const [methods, setMethods] = useState(initialMethods);
  const [msg, setMsg] = useState(() =>
    errorCode ? googleLinkError(errorCode) : '',
  );
  const [busy, setBusy] = useState(false);

  const google = methods.find((m) => m.providerId === 'google');
  const hasPassword = methods.some((m) => m.providerId === 'credential');

  async function connect() {
    setMsg('');
    setBusy(true);
    try {
      const result = await authClient.linkSocial({
        provider: 'google',
        callbackURL: '/account',
        errorCallbackURL: '/account',
      });
      if (result.error) {
        setMsg(googleLinkError(result.error.code ?? ''));
        setBusy(false);
      }
    } catch {
      setMsg(googleLinkError(''));
      setBusy(false);
    }
  }

  async function disconnect() {
    if (!google) return;
    setMsg('');
    setBusy(true);
    try {
      const result = await authClient.unlinkAccount({ accountId: google.id });
      if (result.error) {
        setMsg(
          result.error.code === 'SESSION_NOT_FRESH'
            ? googleLinkError('SESSION_NOT_FRESH')
            : 'Could not disconnect Google. Please try again.',
        );
        return;
      }
      setMethods((current) => current.filter((m) => m.id !== google.id));
      setMsg('Google is disconnected. Sign in with your email and password.');
    } catch {
      setMsg('Could not disconnect Google. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function sendPasswordLink() {
    setMsg('');
    setBusy(true);
    try {
      const result = await authClient.requestPasswordReset({
        email,
        redirectTo: '/reset-password',
      });
      setMsg(
        result.error
          ? 'Could not send the email. Please try again.'
          : `We sent a link to ${email} to set a password.`,
      );
    } catch {
      setMsg('Could not send the email. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="dashboard-card" aria-labelledby="sign-in-methods">
      <h2 id="sign-in-methods" className="dashboard-card__title">
        Sign-in methods
      </h2>
      {msg && <p role="status">{msg}</p>}
      <table className="data-table data-table--stack">
        <thead>
          <tr>
            <th scope="col">Method</th>
            <th scope="col">Status</th>
            <th scope="col">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className="data-table__title">
              Email and password
            </th>
            <td>
              <span className="data-table__label">Status</span>{' '}
              {hasPassword ? 'Set up' : 'Not set up'}
            </td>
            <td className="data-table__actions">
              {!hasPassword && (
                <button
                  type="button"
                  className="btn btn--small btn--secondary"
                  onClick={sendPasswordLink}
                  disabled={busy}
                >
                  Email me a link to set a password
                </button>
              )}
            </td>
          </tr>
          <tr>
            <th scope="row" className="data-table__title">
              Google
            </th>
            <td>
              <span className="data-table__label">Status</span>{' '}
              {google ? 'Connected' : 'Not connected'}
            </td>
            <td className="data-table__actions">
              {google ? (
                hasPassword ? (
                  <button
                    type="button"
                    className="btn btn--small btn--secondary"
                    onClick={disconnect}
                    disabled={busy}
                  >
                    Disconnect Google
                  </button>
                ) : (
                  <p className="data-table__note">
                    Google is your only way to sign in. Set a password before
                    you disconnect it.
                  </p>
                )
              ) : (
                googleEnabled && (
                  <button
                    type="button"
                    className="btn btn--small btn--secondary"
                    onClick={connect}
                    disabled={busy}
                  >
                    Connect Google
                  </button>
                )
              )}
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}
