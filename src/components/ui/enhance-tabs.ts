/**
 * Upgrades the `Tabs` wrapper's server markup (./Tabs.tsx) to an APG tablist
 * with automatic activation (#715, #718): arrow keys move and select, wrapping,
 * Home and End jump, and the address keeps the chosen section's fragment, so a
 * reload, a shared link or an in-page `#section` link opens the same tab.
 * Without this script the markup stays an in-page nav over stacked sections,
 * and markup whose links name no section here is left that way. Safe to call
 * twice on one root.
 */
export function enhanceTabs(root: HTMLElement): void {
  if (root.dataset.tabsEnhanced === 'true') return;
  const list = root.querySelector<HTMLElement>('.tabs__list');
  const tabs = [...root.querySelectorAll<HTMLAnchorElement>('.tabs__tab')];
  // By id, not as a selector: an id may start with a digit.
  const panels = tabs.map((tab) => {
    const panel = root.ownerDocument.getElementById(
      decodeURIComponent(tab.hash.slice(1)),
    );
    return panel && root.contains(panel) ? panel : null;
  });
  if (!list || tabs.length === 0 || panels.includes(null)) return;
  root.dataset.tabsEnhanced = 'true';

  // The nav becomes the tablist, keeping its aria-label as the name.
  list.setAttribute('role', 'tablist');
  tabs.forEach((tab, i) => {
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panels[i]!.id);
    panels[i]!.setAttribute('role', 'tabpanel');
    panels[i]!.tabIndex = 0;
  });

  function select(index: number, focus: boolean) {
    tabs.forEach((tab, i) => {
      const on = i === index;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      panels[i]!.hidden = !on;
    });
    if (focus) tabs[index]!.focus();
  }

  const fromAddress = () => tabs.findIndex((t) => t.hash === location.hash);
  select(Math.max(fromAddress(), 0), false);

  window.addEventListener('hashchange', () => {
    const index = fromAddress();
    if (index >= 0) select(index, false);
  });

  const last = tabs.length - 1;
  const KEYS: Record<string, (i: number) => number> = {
    ArrowRight: (i) => (i === last ? 0 : i + 1),
    ArrowLeft: (i) => (i === 0 ? last : i - 1),
    Home: () => 0,
    End: () => last,
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', (event) => {
      event.preventDefault();
      select(i, false);
      history.replaceState(history.state, '', tab.hash);
    });
    tab.addEventListener('keydown', (event) => {
      const move = KEYS[event.key];
      if (!move) return;
      event.preventDefault();
      const next = move(i);
      select(next, true);
      history.replaceState(history.state, '', tabs[next]!.hash);
    });
  });
}
