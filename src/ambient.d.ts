// Ambient declarations shared by BOTH TypeScript programs: the Astro/Workers app
// (tsconfig.json) and the Node-side scripts and unit tests (tsconfig.node.json).
//
// `cf workers types` generates the Worker runtime types and the configured
// bindings and vars into .cloudflare/types/, from cloudflare.config.ts. This file
// augments that generated Env with the secrets, which no configuration file
// names, and the Workers-test migration binding.

declare namespace Cloudflare {
  interface Env {
    BETTER_AUTH_SECRET: string;
    EMAIL_API_KEY: string;
    EMAIL_FROM: string;
    TWILIO_ACCOUNT_SID: string;
    TWILIO_AUTH_TOKEN: string;
    TWILIO_FROM: string;
    TURNSTILE_SECRET_KEY: string;
    /**
     * Google OAuth client for individual Google sign-in (#415). Optional: with
     * either unset, Google sign-in is not offered and email/password is
     * unaffected. Identity scopes only — never the association's Drive.
     */
    GOOGLE_CLIENT_ID?: string;
    GOOGLE_CLIENT_SECRET?: string;
    /**
     * The association's Google Drive connection (#290, ADR 0027). Optional:
     * the Drive import appears only when all five are set and DRIVE_TOKEN_KEY
     * is 32 bytes of base64. Its own OAuth client in the sign-in Cloud project,
     * requesting `openid email drive.file` only.
     */
    DRIVE_CLIENT_ID?: string;
    DRIVE_CLIENT_SECRET?: string;
    DRIVE_PICKER_API_KEY?: string;
    DRIVE_PROJECT_NUMBER?: string;
    DRIVE_TOKEN_KEY?: string;
    /**
     * The payment adapter id and its two secrets (ADR 0025, #539, #541).
     * Payments are configured only when PAYMENTS_PROVIDER names a registered
     * adapter AND both secrets are set (`paymentProviderFor`); anything less
     * leaves every payment surface absent. Production sets none of them until
     * the association's merchant account exists, so it stays unconfigured —
     * which is why PAYMENTS_PROVIDER has no `cloudflare.config.ts` entry yet;
     * going live adds one (SETUP.md).
     */
    PAYMENTS_PROVIDER?: string;
    /** The provider's API key; a sandbox key for local testing. */
    PAYMENTS_API_KEY?: string;
    /** The secret the provider signs webhook deliveries with. */
    PAYMENTS_WEBHOOK_SECRET?: string;
    /**
     * The server-only Google API key, restricted to the Calendar API, that
     * reads the Association Calendar (#736). Optional: with no
     * PUBLIC_GOOGLE_CALENDAR_ID nothing reads it, and with an ID but no key
     * every calendar refresh reports a configuration error.
     */
    GOOGLE_CALENDAR_API_KEY?: string;
    /** Anthropic API key for the admin document assistant (Claude generation). */
    ANTHROPIC_API_KEY: string;
    /**
     * First-System-Administrator bootstrap secret (see /api/bootstrap/board).
     * Optional: set only around the one-time bootstrap, and safe to unset
     * afterward — the endpoint self-disables once the
     * `system_admin_bootstrap` singleton is consumed. The legacy
     * BOARD_EMAIL/BOARD_PASSWORD/BOARD_NAME sign-up vars were retired with
     * the phase 3c rewrite (#219).
     */
    BOOTSTRAP_SECRET?: string;
    /** Test-only binding: D1 migrations applied via applyD1Migrations in Workers tests. */
    MIGRATIONS?: import('@cloudflare/vitest-plugin').D1Migration[];
  }
}

interface Env extends Cloudflare.Env {}

// The build-time variables server modules read from `import.meta.env`, which
// Astro inlines. The app program already has Vite's `ImportMetaEnv`; this
// declares them for the Node program too, whose unit tests import those
// modules (`src/server/calendar/cache.ts` through the scheduled jobs).
interface ImportMetaEnv {
  readonly PUBLIC_GOOGLE_CALENDAR_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  onTurnstile?: (token: string) => void;
  turnstileToken?: string;
  turnstile?: { reset: () => void };
}
