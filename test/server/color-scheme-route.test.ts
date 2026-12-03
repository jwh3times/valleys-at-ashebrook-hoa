import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { getDb } from '../../src/server/db/client';
import { cutoverSettings } from '../../src/server/db/cutover-schema';
import { POST } from '../../src/pages/api/preferences/color-scheme';

/**
 * The day/dusk choice (#720, decided on #664): `POST
 * /api/preferences/color-scheme`. It has no session and sits outside every
 * gated namespace, so, like the webhook route, the handler's own checks are
 * the only layer: the write freeze, the exact Origin, the value, and where it
 * sends the browser back to.
 */

const ORIGIN = 'http://localhost';
const URL_ = `${ORIGIN}/api/preferences/color-scheme`;

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

beforeEach(async () => {
  await getDb(env).delete(cutoverSettings);
});

async function setFreeze(value: 'on' | 'off') {
  await getDb(env)
    .insert(cutoverSettings)
    .values({ key: 'write_freeze', value, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: cutoverSettings.key,
      set: { value, updatedAt: new Date() },
    });
}

function post(
  fields: Record<string, string> | string,
  headers: Record<string, string> = {},
): Promise<Response> {
  const body =
    typeof fields === 'string'
      ? fields
      : new URLSearchParams(fields).toString();
  const request = new Request(URL_, {
    method: 'POST',
    headers: {
      origin: ORIGIN,
      'content-type': 'application/x-www-form-urlencoded',
      ...headers,
    },
    body,
    redirect: 'manual',
  });
  return (POST as (c: unknown) => Promise<Response>)({ request });
}

/** The attributes of the Set-Cookie header, lowercased, name=value first. */
function cookieParts(response: Response): string[] {
  const header = response.headers.get('set-cookie');
  expect(header, 'a Set-Cookie header').not.toBeNull();
  return header!.split(';').map((part) => part.trim());
}

describe('POST /api/preferences/color-scheme', () => {
  it('saves dusk in a one-year __Host- cookie and sends the browser back', async () => {
    const response = await post({
      scheme: 'dark',
      return: '/documents?q=pool',
    });
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/documents?q=pool');
    const [pair, ...attributes] = cookieParts(response);
    expect(pair).toBe('__Host-color-scheme=dark');
    expect(attributes.map((a) => a.toLowerCase()).sort()).toEqual(
      [
        'httponly',
        'max-age=31536000',
        'path=/',
        'samesite=lax',
        'secure',
      ].sort(),
    );
  });

  it('saves day the same way', async () => {
    const response = await post({ scheme: 'light', return: '/' });
    expect(response.status).toBe(303);
    expect(cookieParts(response)[0]).toBe('__Host-color-scheme=light');
  });

  it('deletes the cookie to follow the device again', async () => {
    const response = await post({ scheme: 'system', return: '/about' });
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/about');
    const [pair, ...attributes] = cookieParts(response);
    expect(pair).toBe('__Host-color-scheme=');
    const lower = attributes.map((a) => a.toLowerCase());
    expect(lower).toContain('max-age=0');
    expect(lower).toContain('path=/');
    expect(lower).toContain('secure');
    expect(lower.some((a) => a.startsWith('domain='))).toBe(false);
  });

  it('answers 204 with no redirect when the script asks for JSON', async () => {
    const response = await post(
      { scheme: 'dark' },
      { accept: 'application/json' },
    );
    expect(response.status).toBe(204);
    expect(response.headers.get('location')).toBeNull();
    expect(cookieParts(response)[0]).toBe('__Host-color-scheme=dark');
  });

  it('is never cached', async () => {
    const response = await post({ scheme: 'dark', return: '/' });
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  for (const scheme of ['', 'Dark', 'blue', 'light ', 'auto']) {
    it(`answers 400 to the scheme ${JSON.stringify(scheme)} and sets nothing`, async () => {
      const response = await post({ scheme, return: '/' });
      expect(response.status).toBe(400);
      expect(response.headers.get('set-cookie')).toBeNull();
    });
  }

  it('answers 400 with no scheme at all', async () => {
    const response = await post({ return: '/' });
    expect(response.status).toBe(400);
  });

  it('answers 415 to a body that is not form-encoded', async () => {
    const response = await post('{"scheme":"dark"}', {
      'content-type': 'application/json',
    });
    expect(response.status).toBe(415);
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it('answers 415 to a form-shaped body sent as another media type', async () => {
    const response = await post('scheme=dark&return=%2F', {
      'content-type': 'text/plain',
    });
    expect(response.status).toBe(415);
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it('checks the Origin before the media type or the value', async () => {
    const response = await post('{"scheme":"purple"}', {
      origin: 'https://evil.example',
      'content-type': 'application/json',
    });
    expect(response.status).toBe(403);
  });

  it("accepts the form type with a charset, as the script's fetch sends it", async () => {
    const response = await post(
      { scheme: 'dark' },
      {
        'content-type': 'Application/X-WWW-Form-Urlencoded;charset=UTF-8',
        accept: 'application/json',
      },
    );
    expect(response.status).toBe(204);
    expect(cookieParts(response)[0]).toBe('__Host-color-scheme=dark');
  });

  it('accepts a URLSearchParams body with no explicit content type', async () => {
    const request = new Request(URL_, {
      method: 'POST',
      headers: { origin: ORIGIN, accept: 'application/json' },
      body: new URLSearchParams({ scheme: 'light' }),
    });
    const response = await (POST as (c: unknown) => Promise<Response>)({
      request,
    });
    expect(response.status).toBe(204);
    expect(cookieParts(response)[0]).toBe('__Host-color-scheme=light');
  });

  it('refuses a wrong media type without reading the body', async () => {
    const request = new Request(URL_, {
      method: 'POST',
      headers: { origin: ORIGIN, 'content-type': 'text/plain' },
      body: 'scheme=dark',
    });
    const response = await (POST as (c: unknown) => Promise<Response>)({
      request,
    });
    expect(response.status).toBe(415);
    expect(request.bodyUsed).toBe(false);
  });

  it('checks the media type before the value', async () => {
    const response = await post('scheme=purple', {
      'content-type': 'text/plain',
    });
    expect(response.status).toBe(415);
  });

  /** A body of exactly `length` characters that is a valid dusk choice. */
  const bodyOf = (length: number) => {
    const head = 'scheme=dark&return=%2F&pad=';
    return head + 'x'.repeat(length - head.length);
  };

  it('accepts a body of exactly 2,048 characters', async () => {
    const body = bodyOf(2048);
    expect(body).toHaveLength(2048);
    const response = await post(body, { 'content-length': '2048' });
    expect(response.status).toBe(303);
  });

  it('refuses a body of 2,049 characters', async () => {
    const response = await post(bodyOf(2049));
    expect(response.status).toBe(400);
  });

  it('refuses a declared length of 2,049 before reading the body', async () => {
    const response = await post(
      { scheme: 'dark', return: '/' },
      { 'content-length': '2049' },
    );
    expect(response.status).toBe(400);
  });

  it('refuses a declared length over the limit before reading the body', async () => {
    const response = await post(
      { scheme: 'dark', return: '/' },
      { 'content-length': '100000' },
    );
    expect(response.status).toBe(400);
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it('answers 400 to an oversized body', async () => {
    const response = await post({
      scheme: 'dark',
      return: '/',
      pad: 'x'.repeat(4096),
    });
    expect(response.status).toBe(400);
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it('answers 403 to another origin, a missing Origin and a null Origin', async () => {
    for (const origin of [
      'https://evil.example',
      '',
      'null',
      'http://localhost:8787',
    ]) {
      const response = await post({ scheme: 'dark', return: '/' }, { origin });
      expect(response.status, `Origin ${JSON.stringify(origin)}`).toBe(403);
      expect(response.headers.get('set-cookie')).toBeNull();
    }
  });

  for (const ret of [
    'https://evil.example/',
    '//evil.example/',
    '/\\evil.example/',
    '/\t/evil.example/',
    '/\t/evil.example/x',
    // Dot segments the URL parser removes, leaving a protocol-relative path.
    '/.//evil.example/',
    '/a/..//evil.example/x',
    '/%2e//evil.example/',
    'documents',
    'javascript:alert(1)',
    '',
  ]) {
    it(`sends the browser home for the return ${JSON.stringify(ret)}`, async () => {
      const response = await post({ scheme: 'dark', return: ret });
      expect(response.status).toBe(303);
      expect(response.headers.get('location')).toBe('/');
    });
  }

  it('sends the browser home with no return field', async () => {
    const response = await post({ scheme: 'dark' });
    expect(response.headers.get('location')).toBe('/');
  });

  it('keeps the path and query of a same-origin return', async () => {
    const response = await post({
      scheme: 'dark',
      return: '/meetings/m-1?x=1',
    });
    expect(response.headers.get('location')).toBe('/meetings/m-1?x=1');
  });

  it('answers 503 and saves nothing while the site is frozen', async () => {
    await setFreeze('on');
    const response = await post(
      { scheme: 'dark', return: '/' },
      { origin: 'https://evil.example' },
    );
    expect(response.status).toBe(503);
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it('saves again once the freeze lifts', async () => {
    await setFreeze('off');
    const response = await post({ scheme: 'dark', return: '/' });
    expect(response.status).toBe(303);
  });
});

/**
 * Structural guard, sibling of `webhook-routes-all-gated.test.ts`: every
 * module under src/pages/api/preferences/ has no session and no middleware
 * gate, so each exported verb must refuse another origin itself. A second
 * preference route cannot ship without its own Origin check.
 */
const modules = import.meta.glob('../../src/pages/api/preferences/**/*.ts', {
  eager: true,
}) as Record<string, Record<string, unknown>>;

const VERBS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'ALL'] as const;

const cases: { name: string; verb: string; handler: unknown }[] = [];
for (const [path, mod] of Object.entries(modules)) {
  const name =
    path.split('/src/pages/api/preferences/')[1]?.replace(/\.ts$/, '') ?? path;
  for (const verb of VERBS) {
    const handler = mod[verb];
    if (typeof handler === 'function') cases.push({ name, verb, handler });
  }
}

describe('every preference route refuses another origin', () => {
  it('found preference route modules to check', () => {
    // Guards against a glob that matches nothing.
    expect(cases.map((c) => `${c.name} ${c.verb}`)).toContain(
      'color-scheme POST',
    );
  });

  it('exports only POST', () => {
    expect(cases.filter((c) => c.verb !== 'POST')).toEqual([]);
  });

  for (const { name, verb, handler } of cases) {
    it(`${name} ${verb} answers 403 to another origin and sets nothing`, async () => {
      const response = await (handler as (c: unknown) => Promise<Response>)({
        request: new Request(`${ORIGIN}/api/preferences/${name}`, {
          method: verb,
          headers: {
            origin: 'https://evil.example',
            'content-type': 'application/x-www-form-urlencoded',
          },
          body: verb === 'GET' ? undefined : 'scheme=dark',
        }),
      });
      expect(response.status).toBe(403);
      expect(response.headers.get('set-cookie')).toBeNull();
    });
  }
});
