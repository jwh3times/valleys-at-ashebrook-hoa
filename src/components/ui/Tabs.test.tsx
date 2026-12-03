import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import Tabs from './Tabs';
import { enhanceTabs } from './enhance-tabs';

const SECTIONS = [
  { id: 'summary', label: 'Summary', content: <p>What was decided.</p> },
  { id: 'documents', label: 'Documents', content: <p>Agenda and minutes.</p> },
  { id: 'motions', label: 'Motions', content: <p>Two motions carried.</p> },
];

function renderRecord() {
  const view = render(<Tabs label="Meeting record" tabs={SECTIONS} />);
  return view.container.querySelector('[data-tabs]') as HTMLElement;
}

describe('Tabs, as the server renders them', () => {
  it('is an in-page nav of links over every section, all shown', () => {
    renderRecord();
    const nav = screen.getByRole('navigation', { name: 'Meeting record' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Summary', '#summary'],
      ['Documents', '#documents'],
      ['Motions', '#motions'],
    ]);
    expect(screen.getByText('What was decided.')).toBeVisible();
    expect(screen.getByText('Two motions carried.')).toBeVisible();
    expect(screen.queryByRole('tablist')).toBeNull();
  });
});

describe('Tabs, upgraded by the page script', () => {
  beforeEach(() => {
    history.replaceState(null, '', '/meetings/1');
  });

  it('becomes an APG tablist showing only the first panel', () => {
    enhanceTabs(renderRecord());
    const tablist = screen.getByRole('tablist', { name: 'Meeting record' });
    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual([
      'true',
      'false',
      'false',
    ]);
    expect(tabs.map((t) => t.tabIndex)).toEqual([0, -1, -1]);
    const panel = screen.getByRole('tabpanel', { name: 'Summary' });
    expect(panel).toHaveTextContent('What was decided.');
    expect(screen.getByText('Two motions carried.')).not.toBeVisible();
  });

  it('opens on the section the address names', () => {
    history.replaceState(null, '', '/meetings/1#motions');
    enhanceTabs(renderRecord());
    expect(screen.getByRole('tab', { name: 'Motions' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByText('Two motions carried.')).toBeVisible();
    expect(screen.getByText('What was decided.')).not.toBeVisible();
  });

  it('switches on click and keeps the address in step', () => {
    enhanceTabs(renderRecord());
    fireEvent.click(screen.getByRole('tab', { name: 'Documents' }));
    expect(screen.getByText('Agenda and minutes.')).toBeVisible();
    expect(screen.getByText('What was decided.')).not.toBeVisible();
    expect(location.hash).toBe('#documents');
  });

  it('moves with the arrow keys, wrapping, and with Home and End', () => {
    enhanceTabs(renderRecord());
    const tab = (name: string) => screen.getByRole('tab', { name });
    tab('Summary').focus();

    fireEvent.keyDown(tab('Summary'), { key: 'ArrowRight' });
    expect(tab('Documents')).toHaveFocus();
    expect(tab('Documents')).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(tab('Documents'), { key: 'End' });
    expect(tab('Motions')).toHaveFocus();

    fireEvent.keyDown(tab('Motions'), { key: 'ArrowRight' });
    expect(tab('Summary')).toHaveFocus();

    fireEvent.keyDown(tab('Summary'), { key: 'ArrowLeft' });
    expect(tab('Motions')).toHaveFocus();

    fireEvent.keyDown(tab('Motions'), { key: 'Home' });
    expect(tab('Summary')).toHaveFocus();
    expect(screen.getByText('What was decided.')).toBeVisible();
  });

  it('follows an in-page link to a section, as a hash change', () => {
    enhanceTabs(renderRecord());
    history.replaceState(null, '', '/meetings/1#motions');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(screen.getByRole('tab', { name: 'Motions' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByText('Two motions carried.')).toBeVisible();
  });

  it('follows a hash change back to the first section', () => {
    history.replaceState(null, '', '/meetings/1#motions');
    enhanceTabs(renderRecord());
    history.replaceState(null, '', '/meetings/1#summary');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(screen.getByRole('tab', { name: 'Summary' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByText('What was decided.')).toBeVisible();
  });

  it('keeps the open section when the address names an anchor outside it', () => {
    enhanceTabs(renderRecord());
    fireEvent.click(screen.getByRole('tab', { name: 'Documents' }));
    history.replaceState(null, '', '/meetings/1#site-footer');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(screen.getByRole('tab', { name: 'Documents' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByText('Agenda and minutes.')).toBeVisible();
  });

  it('leaves markup whose links name no section as a plain nav', () => {
    const { container } = render(
      <Tabs
        label="Broken record"
        tabs={[{ id: '1st', label: 'First', content: <p>One.</p> }]}
      />,
    );
    const root = container.querySelector('[data-tabs]') as HTMLElement;
    root.querySelector('section')!.id = 'elsewhere';
    expect(() => enhanceTabs(root)).not.toThrow();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.getByText('One.')).toBeVisible();
  });

  it('upgrades a record only once', () => {
    const root = renderRecord();
    enhanceTabs(root);
    enhanceTabs(root);
    const replace = vi.spyOn(history, 'replaceState');
    try {
      fireEvent.click(screen.getByRole('tab', { name: 'Documents' }));
      expect(replace).toHaveBeenCalledTimes(1);
    } finally {
      replace.mockRestore();
    }
  });

  it('never takes over an element outside its own record', () => {
    render(
      <>
        <section id="elsewhere">
          <p>Outside the record.</p>
        </section>
        <Tabs
          label="Short record"
          tabs={[{ id: 'summary', label: 'Summary', content: <p>In.</p> }]}
        />
      </>,
    );
    const root = document.querySelector('[data-tabs]') as HTMLElement;
    root.querySelector('a')!.setAttribute('href', '#elsewhere');
    enhanceTabs(root);
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(document.getElementById('elsewhere')).not.toHaveAttribute('role');
    expect(screen.getByText('Outside the record.')).toBeVisible();
  });
});
