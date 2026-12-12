// The admin shell's own page guard (#743). `src/middleware.ts` redirects a
// caller without `board` away from `/admin*` as the production backstop; each
// admin page repeats the check in its frontmatter, and that is the tested
// layer (`test/server/admin-pages.test.ts`), because the Container API never
// runs middleware. Both build the redirect here, so its shape is shared; the
// middleware passes the decoded path it routes on, the page the URL's own,
// and `adminReturnPath` checks whichever arrives.

import type { AuthContext } from './guards';

/** Where a caller without `board` is sent: sign-in, with the admin page and
 * its query as `next` (honoured by `adminReturnPath` in `src/lib/return-path`). */
export function adminSignInLocation(pathname: string, search: string): string {
  return `/login?next=${encodeURIComponent(`${pathname}${search}`)}`;
}

/** The redirect for a caller who may not see an admin page, or null for a
 * board admin. Fails closed: no context is no access. */
export function adminPageRedirect(
  authContext: AuthContext | null | undefined,
  url: URL,
): string | null {
  if (authContext?.capabilities.has('board')) return null;
  return adminSignInLocation(url.pathname, url.search);
}

/** The signed-in Account's email, for the shell's "Signed in as", or null
 * when the row is gone (the session outlived its account). */
export async function adminAccountEmail(
  env: Env,
  userId: string,
): Promise<string | null> {
  const row = await env.DATABASE.prepare('SELECT email FROM users WHERE id = ?')
    .bind(userId)
    .first<{ email: string }>();
  return row?.email ?? null;
}
