// The day/dusk control's enhancement (#720, decided on #664): with JavaScript a
// choice repaints the page at once, as the server would render it, and is
// saved in the background. The markup is the server's, from SchemeControl and
// SchemeReset; the page suites check that markup itself.
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { enhanceSchemeForms } from '../../src/lib/scheme-control';

const ACTION = '/api/preferences/color-scheme';

function page(scheme: 'light' | 'dark' | null): void {
  if (scheme) document.documentElement.dataset.colorScheme = scheme;
  else delete document.documentElement.dataset.colorScheme;
  document.head.innerHTML = scheme
    ? `<meta name="theme-color" content="${scheme === 'dark' ? '#0b1513' : '#f6f4ee'}">`
    : `<meta name="theme-color" content="#f6f4ee" media="(prefers-color-scheme: light)">
       <meta name="theme-color" content="#0b1513" media="(prefers-color-scheme: dark)">`;
  document.body.innerHTML = `
    <form method="post" action="${ACTION}" data-scheme-form data-scheme-control>
      <input type="hidden" name="return" value="/">
      <button type="submit" name="scheme" value="light">Switch to day</button>
      <button type="submit" name="scheme" value="dark">Switch to dusk</button>
    </form>
    <form method="post" action="${ACTION}" data-scheme-form data-scheme-reset ${scheme ? '' : 'hidden'}>
      <button type="submit" name="scheme" value="system">Use device setting</button>
    </form>`;
}

const button = (name: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent === name)!;

/** Submits as a click on `name` would, and reports whether it was cancelled. */
function choose(name: string): boolean {
  const submitter = button(name);
  const event = new SubmitEvent('submit', {
    bubbles: true,
    cancelable: true,
    submitter,
  });
  submitter.form!.dispatchEvent(event);
  return event.defaultPrevented;
}

const themeColors = () =>
  [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => [
    m.getAttribute('content'),
    m.getAttribute('media'),
  ]);

const resetHidden = () =>
  document.querySelector<HTMLFormElement>('form[data-scheme-reset]')!.hidden;

let fetchMock: ReturnType<typeof vi.fn>;

beforeAll(() => {
  enhanceSchemeForms(document);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubFetch(result: Promise<Response>) {
  fetchMock = vi.fn(() => result);
  vi.stubGlobal('fetch', fetchMock);
}

describe('the day/dusk enhancement', () => {
  it('switches to dusk at once, without a reload, and shows the footer reset', () => {
    stubFetch(Promise.resolve(new Response(null, { status: 204 })));
    page(null);
    expect(choose('Switch to dusk')).toBe(true);
    expect(document.documentElement.dataset.colorScheme).toBe('dark');
    expect(themeColors()).toEqual([['#0b1513', null]]);
    expect(resetHidden()).toBe(false);
    expect(document.documentElement.classList).not.toContain(
      'scheme-switching',
    );
  });

  it('saves the choice in the background as a JSON-accepting form post', async () => {
    stubFetch(Promise.resolve(new Response(null, { status: 204 })));
    page('dark');
    choose('Switch to day');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new URL(url, 'http://localhost').pathname).toBe(ACTION);
    expect(init.method).toBe('POST');
    expect((init.body as URLSearchParams).toString()).toBe('scheme=light');
    expect(new Headers(init.headers).get('accept')).toBe('application/json');
    expect(document.documentElement.dataset.colorScheme).toBe('light');
    expect(themeColors()).toEqual([['#f6f4ee', null]]);
  });

  it('follows the device again from the footer: no attribute, two theme colours', () => {
    stubFetch(Promise.resolve(new Response(null, { status: 204 })));
    page('dark');
    expect(choose('Use device setting')).toBe(true);
    expect(document.documentElement.dataset.colorScheme).toBeUndefined();
    expect(themeColors()).toEqual([
      ['#f6f4ee', '(prefers-color-scheme: light)'],
      ['#0b1513', '(prefers-color-scheme: dark)'],
    ]);
    expect(resetHidden()).toBe(true);
    expect(
      (fetchMock.mock.calls[0]![1]!.body as URLSearchParams).toString(),
    ).toBe('scheme=system');
  });

  it('still repaints when the save is refused or fails', async () => {
    stubFetch(Promise.reject(new TypeError('offline')));
    page(null);
    expect(choose('Switch to dusk')).toBe(true);
    expect(document.documentElement.dataset.colorScheme).toBe('dark');
    await Promise.resolve();
  });

  it('leaves any other form alone', () => {
    stubFetch(Promise.resolve(new Response(null, { status: 204 })));
    page(null);
    document.body.insertAdjacentHTML(
      'beforeend',
      '<form action="/elsewhere"><button type="submit" name="scheme" value="dark">Other</button></form>',
    );
    expect(choose('Other')).toBe(false);
    expect(document.documentElement.dataset.colorScheme).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
