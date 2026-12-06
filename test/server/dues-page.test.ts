// The /dues page on the Member dashboard (#725), rendered through the Astro
// Container API inside the Workers runtime so its dues read is the real one.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import { getDb } from '../../src/server/db/client';
import { settings } from '../../src/server/db/schema';
import { DEFAULT_SITE_SETTINGS } from '../../src/lib/types';
import DuesPage from '../../src/pages/dues.astro';
import { callerContext } from './caller-context';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

beforeEach(async () => {
  await getDb(env).delete(settings);
});

async function render(officialMode: boolean, authContext: unknown) {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  return container.renderToString(DuesPage, {
    request: new Request('http://localhost/dues'),
    locals: {
      site: { ...DEFAULT_SITE_SETTINGS, officialMode },
      authContext,
    } as unknown as App.Locals,
  });
}

/** The "Your account" sidebar, or undefined when the page has none. */
function sidebar(html: string): string | undefined {
  return html.match(/<nav aria-label="Your account"[\s\S]*?<\/nav>/)?.[0];
}

describe('/dues', () => {
  it('shows the annual assessment and every way to pay in official mode', async () => {
    await getDb(env)
      .insert(settings)
      .values({
        key: 'dues',
        value: JSON.stringify({
          amount: '$250 / year',
          dueDate: 'Due January 31',
          notes: 'A late fee applies after March 1.',
          paymentOptions: [
            { label: 'Mail a check', details: 'To the treasurer' },
          ],
        }),
        updatedAt: new Date(),
      });

    const html = await render(true, null);
    expect(html).toContain('Annual assessment');
    expect(html).toContain('$250 / year');
    expect(html).toContain('Due January 31');
    expect(html).toContain('A late fee applies after March 1.');
    expect(html).toContain('Mail a check');
    expect(html).toContain('To the treasurer');
  });

  it('says the HOA handles dues in resident mode, and collects nothing', async () => {
    const html = await render(false, null);
    expect(html).toContain('This resident-run site does not collect payments');
    expect(html).not.toContain('Annual assessment');
  });

  it('marks Dues current in a signed-in homeowner’s sidebar', async () => {
    const nav = sidebar(
      await render(true, callerContext('u1', 'homeowner', ['p1'])),
    );
    expect(nav).toBeDefined();
    expect(nav).toMatch(/<a href="\/dues"[^>]*aria-current="page"/);
    expect(nav).toContain('href="/proxies"');
  });

  it('gives a signed-out visitor no sidebar', async () => {
    expect(sidebar(await render(true, null))).toBeUndefined();
  });
});
