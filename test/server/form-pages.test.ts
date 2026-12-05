// The Form template (#722, slice 7 of #715): sign in, create account, reset
// password, verify property, tenant invitation and contact, as the SignIn
// artboard draws them. Rendered through the Astro Container API, as a visitor
// would receive each page.
//
// The "Welcome back" and "You're all set" lines are built from gated items,
// each shown only under its own page's test (#676 §9–10): homeowner documents
// always; your lot's records with Lot Records visible; proxies in official
// mode; online ballots with live voting on. The renter line shows only where
// `/tenants` exists.
import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactServerRenderer from '@astrojs/react/server.js';
import LoginPage from '../../src/pages/login.astro';
import RegisterPage from '../../src/pages/register.astro';
import VerifyPropertyPage from '../../src/pages/verify-property.astro';
import ResetPasswordPage from '../../src/pages/reset-password.astro';
import ContactPage from '../../src/pages/contact.astro';
import { DEFAULT_SITE_SETTINGS, type SiteSettings } from '../../src/lib/types';

const mutableEnv = env as unknown as Record<string, unknown>;
const priorSiteKey = mutableEnv.TURNSTILE_SITE_KEY;

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
  // Cloudflare's documented always-pass test site key.
  mutableEnv.TURNSTILE_SITE_KEY = '1x00000000000000000000AA';
});

afterAll(() => {
  mutableEnv.TURNSTILE_SITE_KEY = priorSiteKey;
});

type Page = typeof LoginPage;

async function render(
  page: Page,
  path: string,
  site: Partial<SiteSettings> = {},
): Promise<string> {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    renderer: reactServerRenderer,
    name: '@astrojs/react',
  });
  const response = await container.renderToResponse(page, {
    locals: {
      site: { ...DEFAULT_SITE_SETTINGS, ...site },
    } as unknown as App.Locals,
    request: new Request(`http://localhost${path}`),
  });
  return response.text();
}

/** The page's visible text, tags dropped and whitespace collapsed. */
function text(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/\s+/g, ' ');
}

const RESIDENT: Partial<SiteSettings> = {};
const OFFICIAL: Partial<SiteSettings> = { officialMode: true };
const OFFICIAL_LOT_RECORDS: Partial<SiteSettings> = {
  officialMode: true,
  lotRecordsEnabled: true,
};
const OFFICIAL_LIVE_VOTING: Partial<SiteSettings> = {
  officialMode: true,
  liveVotingEnabled: true,
};

describe('/login', () => {
  it.each([
    ['resident mode', RESIDENT, 'Sign in to see homeowner documents.'],
    [
      'official mode',
      OFFICIAL,
      'Sign in to see homeowner documents and proxies.',
    ],
    [
      'official mode with Lot Records on',
      OFFICIAL_LOT_RECORDS,
      'Sign in to see homeowner documents, your lot’s records and proxies.',
    ],
    [
      'official mode with live voting on',
      OFFICIAL_LIVE_VOTING,
      'Sign in to see homeowner documents, proxies and online ballots.',
    ],
  ])('says what signing in opens in %s', async (_, site, line) => {
    const html = await render(LoginPage, '/login', site);
    expect(text(html)).toContain('Welcome back');
    expect(text(html)).toContain(line);
  });

  it('promises no online ballots while official mode is off, whatever the voting flag says', async () => {
    const html = await render(LoginPage, '/login', { liveVotingEnabled: true });
    expect(text(html)).toContain('Sign in to see homeowner documents.');
    expect(text(html)).not.toContain('ballots');
  });

  it('points a renter at the owner only where /tenants exists', async () => {
    const renter = 'Renting? The owner can ask for you to be added as a tenant';
    for (const site of [RESIDENT, OFFICIAL, { tenantAccessEnabled: true }]) {
      expect(text(await render(LoginPage, '/login', site))).not.toContain(
        renter,
      );
    }
    const html = await render(LoginPage, '/login', {
      officialMode: true,
      tenantAccessEnabled: true,
    });
    expect(text(html)).toContain(renter);
  });

  it('renders the sign-in form on the server, so it is there without JavaScript', async () => {
    const html = await render(LoginPage, '/login');
    expect(html).toMatch(/<main[\s\S]*<form[\s\S]*<\/main>/);
    expect(html).toMatch(/<label[^>]*for="sign-in-email"[^>]*>Email<\/label>/);
    expect(html).toMatch(/<input[^>]*id="sign-in-password"/);
  });

  it('says why a Google sign-in failed in the first paint, read from the URL on the server', async () => {
    const prior = {
      id: mutableEnv.GOOGLE_CLIENT_ID,
      secret: mutableEnv.GOOGLE_CLIENT_SECRET,
    };
    mutableEnv.GOOGLE_CLIENT_ID = 'pages-google-client-id';
    mutableEnv.GOOGLE_CLIENT_SECRET = 'pages-google-client-secret';
    try {
      const html = await render(LoginPage, '/login?error=access_denied');
      expect(text(html)).toContain('Google sign-in was cancelled');
      expect(text(await render(LoginPage, '/login'))).not.toContain(
        'Google sign-in was cancelled',
      );
    } finally {
      mutableEnv.GOOGLE_CLIENT_ID = prior.id;
      mutableEnv.GOOGLE_CLIENT_SECRET = prior.secret;
    }
  });

  it('marks this side of the Sign in / Create account switch and keeps an invitation', async () => {
    const token = 'A'.repeat(43);
    const html = await render(
      LoginPage,
      `/login?next=${encodeURIComponent(`/tenant-invite?token=${token}`)}`,
    );
    const nav = html.match(/<nav[^>]*aria-label="Account"[\s\S]*?<\/nav>/)![0];
    expect(nav).toMatch(/<a[^>]*aria-current="page"[^>]*>\s*Sign in\s*<\/a>/);
    expect(nav).toMatch(
      /<a[^>]*href="\/register\?next=[^"]*tenant-invite[^"]*"[^>]*>\s*Create account/,
    );
  });
});

describe('/register', () => {
  it('opens the four account steps on the first, and marks its side of the switch', async () => {
    const html = await render(RegisterPage, '/register');
    expect(text(html)).toContain('Create your account');
    const steps = html.match(/<ol[^>]*aria-label="Steps"[\s\S]*?<\/ol>/)![0];
    expect(text(steps).trim()).toBe('Account Your lot Code Done');
    expect(steps).toMatch(/<li[^>]*aria-current="step"[^>]*>[\s\S]*?Account/);
    expect(steps.match(/aria-current="step"/g)).toHaveLength(1);
    const nav = html.match(/<nav[^>]*aria-label="Account"[\s\S]*?<\/nav>/)![0];
    expect(nav).toMatch(
      /<a[^>]*aria-current="page"[^>]*>\s*Create account\s*<\/a>/,
    );
  });

  it('renders the sign-up form on the server, with a label on every field', async () => {
    const html = await render(RegisterPage, '/register');
    expect(html).toMatch(/<main[\s\S]*<form[\s\S]*<\/main>/);
    for (const [id, label] of [
      ['register-name', 'Name'],
      ['register-email', 'Email'],
      ['register-password', 'Password'],
    ]) {
      expect(html).toMatch(
        new RegExp(`<label[^>]*for="${id}"[^>]*>${label}</label>`),
      );
      expect(html).toMatch(new RegExp(`<input[^>]*id="${id}"`));
    }
  });

  it('points a renter at the owner only where /tenants exists', async () => {
    const renter = 'Renting? The owner can ask for you to be added as a tenant';
    expect(
      text(await render(RegisterPage, '/register', OFFICIAL)),
    ).not.toContain(renter);
    expect(
      text(
        await render(RegisterPage, '/register', {
          officialMode: true,
          tenantAccessEnabled: true,
        }),
      ),
    ).toContain(renter);
  });
});

/**
 * The verify form's success step. The page renders it on the server and
 * hands it to the form as its `done` slot, which Astro ships inside the
 * island as a template until the form reaches that step.
 */
function doneStep(html: string): string {
  return html.match(
    /<template data-astro-template="done">([\s\S]*?)<\/template>/,
  )![1]!;
}

describe('/verify-property', () => {
  it('opens on the second account step with the kept strings and labelled fields', async () => {
    const html = await render(VerifyPropertyPage, '/verify-property');
    const steps = html.match(/<ol[^>]*aria-label="Steps"[\s\S]*?<\/ol>/)![0];
    const current = steps.match(
      /<li[^>]*aria-current="step"[^>]*>([\s\S]*?)<\/li>/,
    )![1];
    expect(text(current).trim()).toBe('Your lot');
    expect(html).toMatch(/<h1[^>]*>Verify your property<\/h1>/);
    expect(text(html)).toContain(
      'We compare your address and name with the association’s owner records',
    );
    expect(html).toMatch(/<label[^>]*>Street address<\/label>/);
    expect(html).toMatch(/<label[^>]*>Name as it appears on the deed<\/label>/);
    // The code's channel is a labelled radio group, not an unnamed select.
    const group = html.match(/<fieldset[\s\S]*?<\/fieldset>/)![0];
    expect(group).toMatch(/<legend[^>]*>Send the code by<\/legend>/);
    expect(text(group)).toContain('Text message');
    expect(text(group)).toContain('Email');
    expect(group.match(/type="radio"/g)).toHaveLength(2);
  });

  it('renders the Turnstile check inside the form, before its button', async () => {
    const html = await render(VerifyPropertyPage, '/verify-property');
    const form = html.match(
      /<form[^>]*class="form-page__form"[\s\S]*?<\/form>/,
    )![0];
    expect(form).toMatch(
      /class="cf-turnstile"[^>]*data-sitekey="1x00000000000000000000AA"[\s\S]*Send code/,
    );
  });

  it.each([
    [
      'resident mode',
      RESIDENT,
      'Homeowner documents are now open to you.',
      ['/documents', 'Go to the document library'],
    ],
    [
      'official mode',
      OFFICIAL,
      'Homeowner documents and proxies are now open to you.',
      ['/documents', 'Go to the document library'],
    ],
    [
      'official mode with Lot Records on',
      OFFICIAL_LOT_RECORDS,
      'Homeowner documents, your lot’s records and proxies are now open to you.',
      ['/lot-records', 'Go to my lot records'],
    ],
    [
      'official mode with live voting on',
      OFFICIAL_LIVE_VOTING,
      'Homeowner documents, proxies and online ballots are now open to you.',
      ['/documents', 'Go to the document library'],
    ],
  ])(
    'says what verifying opened in %s, and goes there',
    async (_, site, line, [href, label]) => {
      const html = await render(VerifyPropertyPage, '/verify-property', site);
      const done = doneStep(html);
      expect(done).toMatch(/<h1[^>]*>You’re all set<\/h1>/);
      expect(text(done)).toContain(line);
      expect(done).toMatch(
        new RegExp(`<a[^>]*href="${href}"[^>]*>\\s*${label}\\s*</a>`),
      );
    },
  );

  it('points a renter at the owner only where /tenants exists', async () => {
    const renter = 'Renting? The owner can ask for you to be added as a tenant';
    expect(
      text(await render(VerifyPropertyPage, '/verify-property', OFFICIAL)),
    ).not.toContain(renter);
    expect(
      text(
        await render(VerifyPropertyPage, '/verify-property', {
          officialMode: true,
          tenantAccessEnabled: true,
        }),
      ),
    ).toContain(renter);
  });

  it('says verification is unavailable, under the page heading, with no site key', async () => {
    mutableEnv.TURNSTILE_SITE_KEY = '';
    try {
      const html = await render(VerifyPropertyPage, '/verify-property');
      expect(html).toMatch(/<h1[^>]*>Verify your property<\/h1>/);
      expect(text(html)).toContain(
        'Property verification is temporarily unavailable.',
      );
      expect(html).not.toContain('cf-turnstile');
    } finally {
      mutableEnv.TURNSTILE_SITE_KEY = '1x00000000000000000000AA';
    }
  });
});

describe('/reset-password', () => {
  it('renders the new-password form on the server when the link carries a token', async () => {
    const html = await render(
      ResetPasswordPage,
      '/reset-password?token=pages-reset-token',
    );
    expect(html).toMatch(/<h1[^>]*>Reset your password<\/h1>/);
    expect(html).toMatch(/<main[\s\S]*<form[\s\S]*<\/main>/);
    expect(html).toMatch(
      /<label[^>]*for="new-password"[^>]*>New password<\/label>/,
    );
    expect(html).not.toContain('missing its token');
  });

  it('says the link is broken, on the server, when it has no token or a spent one', async () => {
    expect(text(await render(ResetPasswordPage, '/reset-password'))).toContain(
      'This reset link is missing its token.',
    );
    expect(
      text(
        await render(
          ResetPasswordPage,
          '/reset-password?token=x&error=INVALID_TOKEN',
        ),
      ),
    ).toContain('This reset link is invalid or has expired.');
  });
});

describe('/contact', () => {
  it('renders the contact form on the server, every field labelled', async () => {
    const priorKey = mutableEnv.WEB3FORMS_KEY;
    mutableEnv.WEB3FORMS_KEY = 'pages-web3forms-key';
    try {
      const html = await render(ContactPage, '/contact');
      expect(html).toMatch(/<main[\s\S]*<form[\s\S]*<\/main>/);
      for (const [id, label] of [
        ['name', 'Your name'],
        ['email', 'Your email'],
        ['subject', 'Subject'],
        ['message', 'Message'],
      ]) {
        expect(html).toMatch(
          new RegExp(`<label[^>]*for="${id}"[^>]*>${label}</label>`),
        );
      }
      // The spam trap is out of sight and out of the accessibility tree.
      expect(html).toMatch(
        /<div[^>]*aria-hidden="true"[^>]*>\s*<label[^>]*>[^<]*<input[^>]*name="botcheck"/,
      );
    } finally {
      mutableEnv.WEB3FORMS_KEY = priorKey;
    }
  });

  it('names who a message reaches in each mode', async () => {
    expect(await render(ContactPage, '/contact')).toMatch(
      /<h1[^>]*>Contact<\/h1>/,
    );
    expect(await render(ContactPage, '/contact', OFFICIAL)).toMatch(
      /<h1[^>]*>Contact the board<\/h1>/,
    );
  });
});

describe('without JavaScript', () => {
  // The forms are in the server HTML but send through JavaScript, as they
  // always have. Without it, a notice above the form says so, and the form
  // posts: an early submit keeps the page's own query (a reset token, an
  // invitation's `next`) and puts nothing typed into the URL.
  const NOTICE = 'Sending this form needs JavaScript.';

  /** The text inside the page's <noscript> elements, which only a browser
   * without JavaScript shows. */
  function noscriptText(html: string): string {
    return [...html.matchAll(/<noscript>([\s\S]*?)<\/noscript>/g)]
      .map((m) => text(m[1]))
      .join(' ');
  }

  it.each([
    ['/login', LoginPage, '/login'],
    ['/register', RegisterPage, '/register'],
    ['/reset-password', ResetPasswordPage, '/reset-password?token=t'],
    ['/verify-property', VerifyPropertyPage, '/verify-property'],
  ])('%s warns inside <noscript> and posts its form', async (_, page, path) => {
    const html = await render(page, path);
    expect(noscriptText(html)).toContain(NOTICE);
    const form = html.match(/<form[^>]*class="form-page__form"[^>]*>/)?.[0];
    expect(form).toContain('method="post"');
  });

  it('/contact warns inside <noscript> before its form', async () => {
    const priorKey = mutableEnv.WEB3FORMS_KEY;
    mutableEnv.WEB3FORMS_KEY = 'pages-web3forms-key';
    try {
      const html = await render(ContactPage, '/contact');
      expect(noscriptText(html)).toContain(NOTICE);
      expect(html.indexOf(NOTICE)).toBeLessThan(
        html.indexOf('class="form-page__form"'),
      );
    } finally {
      mutableEnv.WEB3FORMS_KEY = priorKey;
    }
  });

  it('gives no notice where verification is down and no form shows', async () => {
    const prior = mutableEnv.TURNSTILE_SITE_KEY;
    mutableEnv.TURNSTILE_SITE_KEY = '';
    try {
      const html = await render(VerifyPropertyPage, '/verify-property');
      expect(html).toContain('temporarily unavailable');
      expect(html).not.toContain(NOTICE);
    } finally {
      mutableEnv.TURNSTILE_SITE_KEY = prior;
    }
  });
});
