import { useState, type ReactNode } from 'react';
import { authClient } from '../../lib/auth-client';
import { useLoginForm } from './useLoginForm';
import { returnPathAfterSignIn } from '../../lib/return-path';
import Alert from '../ui/Alert';
import AccountSteps from './AccountSteps';
import { GoogleSignInButton, googleSignInError } from './GoogleAuth';

/**
 * One answer for every sign-up outcome. Better Auth returns
 * `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL` (422) for a taken address, and
 * echoing it told an anonymous visitor which neighbours have accounts here.
 */
const SIGN_UP_RESULT = 'Check your email to verify your account, then sign in.';

export function RegisterForm({
  googleEnabled = false,
}: { googleEnabled?: boolean } = {}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    // An invited tenant's verification link brings them back to the invitation.
    const callbackURL = returnPathAfterSignIn(window.location.search);
    const { error } = await authClient.signUp.email({
      email,
      password,
      name,
      callbackURL,
    });
    // An existing UNVERIFIED account gets a fresh verification link, so the
    // one message above is true for the person it most often belongs to: the
    // neighbour who registered, never clicked the link, and is trying again.
    // Fired and ignored — its outcome must not reach the page either.
    if (error) {
      try {
        await authClient.sendVerificationEmail({ email, callbackURL });
      } catch {
        // Deliberately empty: an already-verified account, an unknown address,
        // and a send failure must all look the same from here.
      }
    }
    setMsg(SIGN_UP_RESULT);
  }
  return (
    <form method="post" onSubmit={onSubmit} className="form-page__form">
      <GoogleSignInChoice googleEnabled={googleEnabled} />
      <div className="field">
        <label htmlFor="register-name">Name</label>
        <input
          id="register-name"
          type="text"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="register-email">Email</label>
        <input
          id="register-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="register-password">Password</label>
        <input
          id="register-password"
          type="password"
          autoComplete="new-password"
          aria-describedby="register-password-hint"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={10}
        />
        <span id="register-password-hint" className="field__hint">
          At least 10 characters.
        </span>
      </div>
      {msg && <Alert tone="info">{msg}</Alert>}
      <button type="submit" className="btn form-page__submit">
        Create account
      </button>
    </form>
  );
}

/** "Continue with Google", then a rule reading "or" above the email form. */
function GoogleSignInChoice({ googleEnabled }: { googleEnabled: boolean }) {
  if (!googleEnabled) return null;
  return (
    <>
      <GoogleSignInButton label="Continue with Google" />
      <p className="form-divider">or</p>
    </>
  );
}

export function LoginForm({
  googleEnabled = false,
  googleErrorCode = '',
}: { googleEnabled?: boolean; googleErrorCode?: string } = {}) {
  // A failed Google redirect comes back here as `?error=<code>`, which the
  // page reads on the server so the first paint already says what failed.
  const googleError =
    googleEnabled && googleErrorCode ? googleSignInError(googleErrorCode) : '';
  const {
    email,
    setEmail,
    password,
    setPassword,
    error,
    info,
    handleSubmit,
    handleReset,
  } = useLoginForm({
    onSignIn: () =>
      window.location.assign(returnPathAfterSignIn(window.location.search)),
  });
  return (
    <form method="post" onSubmit={handleSubmit} className="form-page__form">
      {googleError && <Alert tone="danger">{googleError}</Alert>}
      <GoogleSignInChoice googleEnabled={googleEnabled} />
      <div className="field">
        <label htmlFor="sign-in-email">Email</label>
        <input
          id="sign-in-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>
      <div className="field">
        <div className="form-page__label-row">
          <label htmlFor="sign-in-password" className="field-label">
            Password
          </label>
          <button
            type="button"
            className="form-page__text-button"
            onClick={handleReset}
          >
            Forgot password?
          </button>
        </div>
        <input
          id="sign-in-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
      {info && <Alert tone="info">{info}</Alert>}
      <button type="submit" className="btn form-page__submit">
        Sign in
      </button>
    </form>
  );
}

/**
 * The reset link's `token`, and the `error` Better Auth appends to a spent
 * one, come from the page, which reads them on the server.
 */
export function ResetPasswordForm({
  token = '',
  linkError = '',
}: { token?: string; linkError?: string } = {}) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [status, setStatus] = useState<'idle' | 'error' | 'success'>('idle');
  const [busy, setBusy] = useState(false);

  const invalidLink = !token || linkError === 'INVALID_TOKEN';
  const invalidMessage =
    linkError === 'INVALID_TOKEN'
      ? 'This reset link is invalid or has expired. Request a new one from the sign-in page.'
      : 'This reset link is missing its token. Request a new password reset from the sign-in page.';

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus('idle');
    setMsg('');

    if (invalidLink) {
      setStatus('error');
      setMsg(invalidMessage);
      return;
    }
    if (password.length < 10) {
      setStatus('error');
      setMsg('Password must be at least 10 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setStatus('error');
      setMsg('Passwords do not match.');
      return;
    }

    const resetFailed = () => {
      setStatus('error');
      setMsg(
        'Could not reset your password. Request a new link and try again.',
      );
    };

    setBusy(true);
    try {
      const { error } = await authClient.resetPassword({
        newPassword: password,
        token,
      });

      if (error) {
        resetFailed();
        return;
      }
    } catch {
      resetFailed();
      return;
    } finally {
      setBusy(false);
    }

    setStatus('success');
    setMsg('Password updated. You can now sign in with your new password.');
  }

  if (invalidLink) {
    return (
      <div className="form-page__form">
        <Alert tone="danger">{invalidMessage}</Alert>
        <a className="btn btn--secondary form-page__submit" href="/login">
          Request a new reset link
        </a>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="form-page__form">
        <Alert tone="success">{msg}</Alert>
        <a className="btn form-page__submit" href="/login">
          Sign in
        </a>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={onSubmit} className="form-page__form">
      {msg && (
        <Alert tone={status === 'error' ? 'danger' : 'success'}>{msg}</Alert>
      )}
      <div className="field">
        <label htmlFor="new-password">New password</label>
        <input
          id="new-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={10}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="confirm-password">Confirm new password</label>
        <input
          id="confirm-password"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          minLength={10}
          required
        />
      </div>
      <button type="submit" className="btn form-page__submit" disabled={busy}>
        {busy ? 'Updating...' : 'Set password'}
      </button>
    </form>
  );
}

// Every gate the server can fail before it reaches the roster (malformed
// captcha, an unauthenticated caller, the maintenance freeze) keeps its own
// status code; everything past those gates — matched or not, sent or not —
// answers with the same 200 body, so this component never branches on
// whether anything actually matched or was sent. See #219 D2.
const DEFAULT_REQUEST_ERROR =
  'Could not start verification. Check your information and try again.';
const DEFAULT_REVIEW_ERROR = 'Could not send your request. Please try again.';

const CHANNELS = [
  { value: 'sms', label: 'Text message' },
  { value: 'email', label: 'Email' },
] as const;

/**
 * Verify property, in three of the four account steps (#722): your property,
 * the code, done. The page passes the Turnstile widget as `children`, which
 * sits in the request form before its button, and the success step as
 * `done`, built on the server from what verifying really opens (#676 §10).
 */
export function VerifyPropertyForm({
  children,
  done,
}: {
  children?: ReactNode;
  done?: ReactNode;
} = {}) {
  const [address, setAddress] = useState('');
  const [name, setName] = useState('');
  const [channel, setChannel] = useState<'email' | 'sms'>('email');
  const [code, setCode] = useState('');
  const [stage, setStage] = useState<'request' | 'confirm' | 'done'>('request');
  // The uniform answer to a request, shown under the code step's heading,
  // and the last failure, shown as an alert.
  const [notice, setNotice] = useState('');
  const [msg, setMsg] = useState('');
  const [hasRequested, setHasRequested] = useState(false);
  const [reviewMsg, setReviewMsg] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  async function request(e: React.FormEvent) {
    e.preventDefault();
    const turnstileToken = window.turnstileToken;
    if (!turnstileToken) {
      setMsg('Complete the captcha before requesting a code.');
      return;
    }

    setHasRequested(true);
    try {
      const res = await fetch('/api/verify/request', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          address,
          name,
          channel,
          turnstileToken,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
      };
      if (res.status === 200) {
        // The uniform response never says whether a code went out, so the
        // stage always advances — the message itself is the only signal the
        // caller ever gets.
        setMsg('');
        setNotice(
          data.message ??
            'If the information matches our records, a code has been sent.',
        );
        setStage('confirm');
      } else if (res.status === 400) {
        setMsg(
          data.message ??
            'Could not validate the captcha. Complete it again and retry.',
        );
      } else if (res.status === 401) {
        setMsg('Sign in and try again.');
      } else if (res.status === 503) {
        setMsg(
          'Verification is temporarily unavailable. Please try again later.',
        );
      } else {
        setMsg(DEFAULT_REQUEST_ERROR);
      }
    } finally {
      // The Turnstile token is single-use; reset the widget so a retry (after
      // an error) gets a fresh token instead of failing "Bad captcha".
      if (window.turnstile) window.turnstile.reset();
      window.turnstileToken = undefined;
    }
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/verify/confirm', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    if (res.ok) {
      // A full navigation to the homeowner surface re-resolves the role in
      // middleware, so the confirmation link doubles as the session refresh.
      setMsg('');
      setStage('done');
    } else {
      setMsg('Code invalid or expired.');
    }
  }

  async function askForReview() {
    setReviewBusy(true);
    try {
      const res = await fetch('/api/verify/review', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ address, name }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
      };
      setReviewMsg(data.message ?? DEFAULT_REVIEW_ERROR);
    } catch {
      setReviewMsg(DEFAULT_REVIEW_ERROR);
    } finally {
      setReviewBusy(false);
    }
  }

  const showReviewAction = stage === 'confirm' || hasRequested;
  const reviewAction = showReviewAction && (
    <div className="form-page__form">
      <button
        type="button"
        className="btn btn--secondary"
        onClick={askForReview}
        disabled={reviewBusy}
      >
        Didn't get a code? Ask the board to review
      </button>
      {reviewMsg && <Alert tone="info">{reviewMsg}</Alert>}
    </div>
  );

  if (stage === 'done')
    return (
      <>
        <AccountSteps current={3} />
        {done}
      </>
    );
  return stage === 'request' ? (
    <>
      <AccountSteps current={1} />
      <div className="form-page__heading">
        <h1 className="form-page__title">Verify your property</h1>
        <p className="form-page__lead">
          We compare your address and name with the association’s owner records,
          then send a code to the phone or email already on file.
        </p>
      </div>
      <form method="post" onSubmit={request} className="form-page__form">
        <div className="field">
          <label htmlFor="verify-address">Street address</label>
          <input
            id="verify-address"
            type="text"
            autoComplete="street-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="verify-name">Name as it appears on the deed</label>
          <input
            id="verify-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <fieldset className="form-choices">
          <legend className="field-label">Send the code by</legend>
          {CHANNELS.map(({ value, label }) => (
            <label key={value} className="form-choice">
              <input
                type="radio"
                name="verify-channel"
                value={value}
                checked={channel === value}
                onChange={() => setChannel(value)}
              />
              <span className="form-choice__mark" aria-hidden="true" />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        {children}
        {msg && <Alert tone="danger">{msg}</Alert>}
        <button type="submit" className="btn form-page__submit">
          Send code
        </button>
      </form>
      {reviewAction}
    </>
  ) : (
    <>
      <AccountSteps current={2} />
      <div className="form-page__heading">
        <h1 className="form-page__title">Enter the 6-digit code</h1>
        <p className="form-page__lead">
          {notice} Codes expire after 10 minutes.
        </p>
      </div>
      <form method="post" onSubmit={confirm} className="form-page__form">
        <div className="field">
          <label htmlFor="verify-code">Code</label>
          <input
            id="verify-code"
            className="form-page__code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
        </div>
        {msg && <Alert tone="danger">{msg}</Alert>}
        <button type="submit" className="btn form-page__submit">
          Verify
        </button>
      </form>
      {reviewAction}
    </>
  );
}
