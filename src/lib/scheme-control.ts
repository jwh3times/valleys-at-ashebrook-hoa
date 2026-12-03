// The day/dusk control's enhancement (#720, decided on #664). The forms work
// without it; with it a choice repaints at once, with no transition and no
// reload, and is saved in the background. During a write freeze the save is
// refused but the page still repaints.
import {
  parseColorSchemeChoice,
  themeColorMetas,
  type ColorSchemeChoice,
} from './color-scheme';

const SWITCHING = 'scheme-switching';

/** Repaint `doc` for `choice`, exactly as the server would render it. */
export function applyColorScheme(
  doc: Document,
  choice: ColorSchemeChoice,
): void {
  const root = doc.documentElement;
  // No transition while the tokens flip; one forced style pass, then restore.
  root.classList.add(SWITCHING);
  if (choice === 'system') root.removeAttribute('data-color-scheme');
  else root.setAttribute('data-color-scheme', choice);

  for (const meta of doc.querySelectorAll('meta[name="theme-color"]'))
    meta.remove();
  for (const { content, media } of themeColorMetas(
    choice === 'system' ? null : choice,
  )) {
    const meta = doc.createElement('meta');
    // Attributes rather than properties: `media` is reflected only in
    // recent browsers.
    meta.setAttribute('name', 'theme-color');
    meta.setAttribute('content', content);
    if (media) meta.setAttribute('media', media);
    doc.head.appendChild(meta);
  }

  for (const reset of doc.querySelectorAll<HTMLFormElement>(
    'form[data-scheme-reset]',
  ))
    reset.hidden = choice === 'system';

  void doc.defaultView?.getComputedStyle(root).getPropertyValue('color');
  root.classList.remove(SWITCHING);
}

/** The header control's button now on screen: the partner of the one used. */
function visibleSchemeButton(doc: Document): HTMLButtonElement | undefined {
  return [
    ...doc.querySelectorAll<HTMLButtonElement>(
      'form[data-scheme-control] button',
    ),
  ].find((button) => button.getClientRects().length > 0);
}

export function enhanceSchemeForms(doc: Document): void {
  doc.addEventListener('submit', (event) => {
    const form = event.target;
    if (
      !(form instanceof HTMLFormElement) ||
      !form.hasAttribute('data-scheme-form')
    )
      return;
    const submitter = event.submitter;
    const choice = parseColorSchemeChoice(
      submitter instanceof HTMLButtonElement ? submitter.value : null,
    );
    if (!choice) return;
    event.preventDefault();

    applyColorScheme(doc, choice);
    visibleSchemeButton(doc)?.focus();

    void fetch(form.action, {
      method: 'POST',
      body: new URLSearchParams({ scheme: choice }),
      headers: { accept: 'application/json' },
      credentials: 'same-origin',
    }).catch(() => {
      // Not saved; the page has already repainted, and the next visit follows
      // whatever the cookie still says.
    });
  });
}
