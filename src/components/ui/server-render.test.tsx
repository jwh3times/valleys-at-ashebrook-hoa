// @vitest-environment node
// Astro pages render these wrappers on the server with no client directive
// (#718), so each must produce its whole markup from React's server renderer,
// with no browser and no effect run.
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import TierBadge from './TierBadge';
import StatusBadge from './StatusBadge';
import Alert from './Alert';
import EmptyState from './EmptyState';
import Dialog from './Dialog';
import Tabs from './Tabs';

describe('the ui wrappers, rendered on the server', () => {
  it('renders the badges with their words and classes', () => {
    expect(renderToStaticMarkup(<TierBadge tier="homeowner" />)).toBe(
      '<span class="badge tier-badge tier-badge--homeowner">Homeowners</span>',
    );
    expect(
      renderToStaticMarkup(
        <StatusBadge tone="accent">Voting open</StatusBadge>,
      ),
    ).toBe(
      '<span class="badge status-badge status-badge--accent"><span class="status-badge__dot" aria-hidden="true"></span>Voting open</span>',
    );
  });

  it('renders an alert with its role, icon and words', () => {
    const html = renderToStaticMarkup(
      <Alert tone="danger" title="That didn’t save">
        Reload and try again.
      </Alert>,
    );
    expect(html).toMatch(/^<div class="alert alert--danger" role="alert">/);
    expect(html).toContain('<svg class="alert__icon"');
    expect(html).toContain(
      '<strong class="alert__title">That didn’t save</strong>',
    );
    expect(html).toContain('Reload and try again.');
  });

  it('renders an empty state with its next step', () => {
    const html = renderToStaticMarkup(
      <EmptyState title="No elections yet" action={<a href="/">Home</a>} />,
    );
    expect(html).toContain(
      '<p class="empty-state__title">No elections yet</p>',
    );
    expect(html).toContain(
      '<div class="empty-state__action"><a href="/">Home</a></div>',
    );
  });

  it('renders a dialog closed, named by its title, until the browser opens it', () => {
    const html = renderToStaticMarkup(
      <Dialog open={false} onClose={() => {}} title="Delete it?">
        Gone for good.
      </Dialog>,
    );
    expect(html).toMatch(/^<dialog class="dialog" aria-labelledby="([^"]+)">/);
    expect(html).not.toMatch(/<dialog[^>]* open/);
    const id = html.match(/aria-labelledby="([^"]+)"/)![1];
    expect(html).toContain(
      `<h2 id="${id}" class="dialog__title">Delete it?</h2>`,
    );
  });

  it('renders tabs as an in-page nav over every section, with no tab roles', () => {
    const html = renderToStaticMarkup(
      <Tabs
        label="Meeting record"
        tabs={[
          { id: 'summary', label: 'Summary', content: <p>Decided.</p> },
          { id: 'motions', label: 'Motions', content: <p>Carried.</p> },
        ]}
      />,
    );
    expect(html).toContain(
      '<nav class="tabs__list" aria-label="Meeting record">',
    );
    expect(html).toContain(
      '<a class="tabs__tab" id="summary-tab" href="#summary">Summary</a>',
    );
    expect(html).toContain(
      '<section class="tabs__panel" id="motions" aria-labelledby="motions-tab"><p>Carried.</p></section>',
    );
    expect(html).not.toContain('role=');
    expect(html).not.toContain('hidden');
  });
});
