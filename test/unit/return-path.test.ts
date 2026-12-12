import { describe, expect, it } from 'vitest';
import {
  invitationNextQuery,
  returnPathAfterSignIn,
} from '../../src/lib/return-path';

const TOKEN = 'a'.repeat(43);

const withNext = (next: string) => `?next=${encodeURIComponent(next)}`;

describe('invitationNextQuery', () => {
  it('carries a valid invitation link forward as an encoded next', () => {
    const next = encodeURIComponent(`/tenant-invite?token=${TOKEN}`);
    expect(invitationNextQuery(`?next=${next}`)).toBe(`?next=${next}`);
  });

  it('is empty when there is no next', () => {
    expect(invitationNextQuery('')).toBe('');
  });

  it('is empty when next is anything but an invitation link', () => {
    expect(
      invitationNextQuery(
        `?next=${encodeURIComponent('https://evil.example')}`,
      ),
    ).toBe('');
  });

  it('does not carry an admin page forward to registration', () => {
    expect(invitationNextQuery(withNext('/admin/announcements'))).toBe('');
  });
});

describe('returnPathAfterSignIn', () => {
  it('goes home with no next', () => {
    expect(returnPathAfterSignIn('')).toBe('/');
  });

  it('returns to the invitation an invited tenant opened', () => {
    expect(
      returnPathAfterSignIn(withNext(`/tenant-invite?token=${TOKEN}`)),
    ).toBe(`/tenant-invite?token=${TOKEN}`);
  });

  it.each([
    '/admin',
    '/admin/announcements',
    '/admin/announcements?new',
    '/admin/site-settings?drive=connected',
    '/admin?section=site',
  ])('returns a board admin to the admin page %s', (next) => {
    expect(returnPathAfterSignIn(withNext(next))).toBe(next);
  });

  // One test per value, so each reports on its own.
  it.each([
    '//evil.example/admin',
    '/admin//evil.example',
    '/\\evil.example',
    '/admin\\..\\evil',
    'https://evil.example/admin',
    'javascript:alert(1)//admin',
    '/administrators',
    '/admin-tools',
    '/account',
    '/admin/../account',
    '/admin/%2e%2e/account',
    // Still under /admin once the parser rewrites them, so only the check
    // that the path comes back exactly as written refuses them.
    '/admin/announcements/../documents',
    '/admin/./announcements',
    '/admin/a b',
    // A backslash past the path, where the parser leaves it alone.
    '/admin?\\',
    '/admin/announcements?x=\\evil.example',
    'admin/announcements',
    '',
  ])('goes home for next=%s', (next) => {
    expect(returnPathAfterSignIn(withNext(next))).toBe('/');
  });
});
