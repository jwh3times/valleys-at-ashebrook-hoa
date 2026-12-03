import { useState } from 'react';
import { authClient } from '../../lib/auth-client';

/** Signs out, then reloads home. `className` styles it for where it sits. */
export default function SignOutButton({ className }: { className: string }) {
  const [busy, setBusy] = useState(false);
  async function onClick() {
    setBusy(true);
    try {
      await authClient.signOut();
    } finally {
      // Full navigation so the SSR chrome re-renders as signed-out.
      window.location.assign('/');
    }
  }
  return (
    <button
      type="button"
      className={className}
      onClick={onClick}
      disabled={busy}
    >
      Sign out
    </button>
  );
}
