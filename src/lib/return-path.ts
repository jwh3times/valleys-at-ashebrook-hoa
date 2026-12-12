// Where sign-in and registration return to (#294 slice 4). A tenant who opens
// an invitation link while signed out is sent to sign in or register with the
// link as `next`. Only an invitation link is honoured — the exact path, one
// well-formed token, nothing else — so `next` can never become an open
// redirect or carry a visitor anywhere the site did not put it.

import { INVITATION_TOKEN_PATTERN } from './invitation-token';

const INVITATION_PATH = new RegExp(
  `^/tenant-invite\\?token=(${INVITATION_TOKEN_PATTERN})$`,
);

/** The invitation link named by `next` in `search`, or null. The link is
 * rebuilt from a constant prefix and the validated token, so the destination
 * never begins with anything the visitor supplied. */
export function invitationReturnPath(search: string): string | null {
  const next = new URLSearchParams(search).get('next');
  const token = next === null ? undefined : INVITATION_PATH.exec(next)?.[1];
  return token === undefined ? null : `/tenant-invite?token=${token}`;
}

/** The `?next=` query that carries the invitation named in `search` from
 * sign-in to registration and back, or empty when there is none. */
export function invitationNextQuery(search: string): string {
  const invitation = invitationReturnPath(search);
  return invitation ? `?next=${encodeURIComponent(invitation)}` : '';
}

// An admin page sends a signed-out board admin to sign in with the page as
// `next` (#743), so a deep link survives sign-in.
const ADMIN_PREFIX = /^\/admin(?:[/?]|$)/;
const PARSE_BASE = 'https://return-path.invalid';

/** The admin page named by `next` in `search`, or null. Only exactly
 * `/admin` or a path under `/admin/` is honoured, with its query: never `//`,
 * a backslash, a control character, a scheme, a fragment or a dot segment
 * (encoded or not). The page is returned only when parsing it as a URL
 * changes nothing, so what the browser follows is what was checked. */
export function adminReturnPath(search: string): string | null {
  const next = new URLSearchParams(search).get('next');
  if (next === null || !ADMIN_PREFIX.test(next)) return null;
  // eslint-disable-next-line no-control-regex
  if (/\/\/|\\|[\u0000-\u001f\u007f]/.test(next)) return null;
  const url = new URL(next, PARSE_BASE);
  if (url.origin !== PARSE_BASE) return null;
  if (url.pathname !== '/admin' && !url.pathname.startsWith('/admin/')) {
    return null;
  }
  const page = `${url.pathname}${url.search}`;
  return page === next ? page : null;
}

/** Where to go after signing in: the invitation, else the admin page that
 * sent the caller here, else home. */
export function returnPathAfterSignIn(search: string): string {
  return invitationReturnPath(search) ?? adminReturnPath(search) ?? '/';
}
