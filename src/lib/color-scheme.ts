// Day and dusk (#720, decided on #664). A visitor may choose day or dusk, or
// follow the device. A choice lives only in one cookie on this device; nothing
// is stored in D1 or on the account. Shared by the server (the layout, the
// route) and the header control's script, so it imports nothing.

/** The cookie that holds an explicit choice. Absent means "follow device". */
export const COLOR_SCHEME_COOKIE = '__Host-color-scheme';

/** One year, refreshed on every choice. */
export const COLOR_SCHEME_MAX_AGE = 60 * 60 * 24 * 365;

/** An explicit choice: `light` is day, `dark` is dusk. */
export type ColorScheme = 'light' | 'dark';

/** What the control posts: a choice, or `system` to follow the device. */
export type ColorSchemeChoice = ColorScheme | 'system';

/** The cookie's value as a choice; anything unrecognised is treated as absent. */
export function parseColorScheme(
  value: string | null | undefined,
): ColorScheme | null {
  return value === 'light' || value === 'dark' ? value : null;
}

/** The saved choice in a request's cookies (`Astro.cookies`), or null. */
export function colorSchemeFromCookies(cookies: {
  get(name: string): { value: string } | undefined;
}): ColorScheme | null {
  return parseColorScheme(cookies.get(COLOR_SCHEME_COOKIE)?.value);
}

/** The posted `scheme` field, or null when it is not one of the three. */
export function parseColorSchemeChoice(
  value: string | null | undefined,
): ColorSchemeChoice | null {
  return value === 'system' ? 'system' : parseColorScheme(value);
}

/**
 * The browser toolbar colour on each side: the header's surface token,
 * `--color-bg` in src/styles/tokens.css. test/unit/tokens-contrast.test.ts
 * fails if the two drift apart.
 */
export const THEME_COLOR: Readonly<Record<ColorScheme, string>> = {
  light: '#f6f4ee',
  dark: '#0b1513',
};

/** The `theme-color` metas for a choice: one for a choice, two (by media
 * query) while following the device. */
export function themeColorMetas(
  scheme: ColorScheme | null,
): { content: string; media?: string }[] {
  if (scheme) return [{ content: THEME_COLOR[scheme] }];
  return (['light', 'dark'] as const).map((side) => ({
    content: THEME_COLOR[side],
    media: `(prefers-color-scheme: ${side})`,
  }));
}

/** Turnstile's `data-theme`: `auto` follows the device, as the page does. */
export function turnstileTheme(
  scheme: ColorScheme | null,
): 'light' | 'dark' | 'auto' {
  return scheme ?? 'auto';
}
