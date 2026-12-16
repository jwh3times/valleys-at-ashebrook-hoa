import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { FaqEntry } from '../../lib/faq';

const entry = (id: string, question: string, extra: Partial<FaqEntry> = {}) =>
  ({
    id,
    question,
    answer: `The answer to ${question}`,
    links: [],
    shownWhen: 'always',
    ...extra,
  }) satisfies FaqEntry;

const ROWS: FaqEntry[] = [
  entry('a', 'Is there a pool?'),
  entry('b', 'Where do I park?', { shownWhen: 'official_mode' }),
  entry('c', 'Can I vote online?', { shownWhen: 'live_voting_on' }),
];

const fetchFaqEntries = vi.fn();
const saveFaqEntry = vi.fn();
const reorderFaqEntries = vi.fn();
const deleteFaqEntry = vi.fn();

vi.mock('../../lib/admin', () => ({
  fetchFaqEntries: (...args: unknown[]) => fetchFaqEntries(...args),
  saveFaqEntry: (...args: unknown[]) => saveFaqEntry(...args),
  reorderFaqEntries: (...args: unknown[]) => reorderFaqEntries(...args),
  deleteFaqEntry: (...args: unknown[]) => deleteFaqEntry(...args),
}));

import FaqManager from './FaqManager';

beforeEach(() => {
  fetchFaqEntries.mockReset().mockResolvedValue(ROWS);
  saveFaqEntry.mockReset().mockResolvedValue(undefined);
  reorderFaqEntries.mockReset().mockResolvedValue(undefined);
  deleteFaqEntry.mockReset().mockResolvedValue(undefined);
});

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

async function renderLoaded() {
  render(<FaqManager />);
  await screen.findByRole('button', {
    name: 'Edit FAQ entry: Is there a pool?',
  });
}

describe('the FAQ panel', () => {
  it('says everything in the FAQ is public', async () => {
    await renderLoaded();
    expect(
      screen.getByText(/Everything in the FAQ is public/),
    ).toBeInTheDocument();
  });

  it('lists the entries in order, each with its condition', async () => {
    await renderLoaded();
    const rows = screen.getAllByRole('listitem');
    expect(
      rows.map((r) => r.querySelector('.faq-manager__question')?.textContent),
    ).toEqual(['Is there a pool?', 'Where do I park?', 'Can I vote online?']);
    expect(rows[2]).toHaveTextContent('Shown when: Live voting on');
  });

  it('names two entries with the same question apart by their conditions', async () => {
    fetchFaqEntries.mockResolvedValue([
      entry('off', 'Can I vote online?', { shownWhen: 'live_voting_off' }),
      entry('on', 'Can I vote online?', { shownWhen: 'live_voting_on' }),
    ]);
    render(<FaqManager />);
    expect(
      await screen.findByRole('button', {
        name: 'Edit FAQ entry: Can I vote online? (Live voting off)',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Move up: Can I vote online? (Live voting on)',
      }),
    ).toBeInTheDocument();
  });

  it('suggests trimming only above eight entries', async () => {
    const eight = Array.from({ length: 8 }, (_, i) => entry(`e${i}`, `Q${i}?`));
    fetchFaqEntries.mockResolvedValue(eight);
    const { unmount } = render(<FaqManager />);
    await screen.findByRole('button', { name: 'Edit FAQ entry: Q0?' });
    expect(screen.queryByText(/no more than 8,/)).toBeNull();
    unmount();

    fetchFaqEntries.mockResolvedValue([...eight, entry('e8', 'Q8?')]);
    render(<FaqManager />);
    await screen.findByRole('button', { name: 'Edit FAQ entry: Q8?' });
    expect(screen.getByText(/no more than 8,/)).toBeInTheDocument();
  });

  it('adds an entry with its condition and links', async () => {
    await renderLoaded();
    type('Question', 'When is trash pickup?');
    type('Answer', 'Mondays.\n\nRecycling every other week.');
    fireEvent.change(screen.getByRole('combobox', { name: 'Shown when' }), {
      target: { value: 'resident_mode' },
    });
    type('Link 1 label', 'City trash pickup');
    type('Link 1 address', 'https://example.org/trash');
    fireEvent.click(screen.getByRole('button', { name: 'Add entry' }));
    await waitFor(() => expect(saveFaqEntry).toHaveBeenCalledTimes(1));
    expect(saveFaqEntry).toHaveBeenCalledWith(
      {
        question: 'When is trash pickup?',
        answer: 'Mondays.\n\nRecycling every other week.',
        links: [
          { label: 'City trash pickup', target: 'https://example.org/trash' },
        ],
        shownWhen: 'resident_mode',
      },
      undefined,
    );
    expect(await screen.findByText('FAQ entry added.')).toBeInTheDocument();
  });

  it('holds the limits in the editor', async () => {
    await renderLoaded();
    expect(screen.getByLabelText('Question')).toHaveAttribute(
      'maxlength',
      '160',
    );
    expect(screen.getByLabelText('Answer')).toHaveAttribute(
      'maxlength',
      '1500',
    );
    expect(screen.getByLabelText('Link 1 label')).toHaveAttribute(
      'maxlength',
      '60',
    );
    expect(screen.getByLabelText('Link 2 address')).toHaveAttribute(
      'maxlength',
      '500',
    );
  });

  it('refuses a link address that is neither a site path nor https, without saving', async () => {
    await renderLoaded();
    type('Question', 'Q?');
    type('Answer', 'A.');
    type('Link 1 label', 'Old site');
    type('Link 1 address', 'http://example.com');
    fireEvent.click(screen.getByRole('button', { name: 'Add entry' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/https:\/\//);
    expect(saveFaqEntry).not.toHaveBeenCalled();
  });

  it('edits an entry in place', async () => {
    await renderLoaded();
    fireEvent.click(
      screen.getByRole('button', { name: 'Edit FAQ entry: Where do I park?' }),
    );
    expect(screen.getByLabelText('Question')).toHaveValue('Where do I park?');
    type('Question', 'Where can guests park?');
    fireEvent.click(screen.getByRole('button', { name: 'Save entry' }));
    await waitFor(() => expect(saveFaqEntry).toHaveBeenCalledTimes(1));
    expect(saveFaqEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        question: 'Where can guests park?',
        shownWhen: 'official_mode',
      }),
      'b',
    );
  });

  it('moves an entry down by sending the whole new order', async () => {
    await renderLoaded();
    fireEvent.click(
      screen.getByRole('button', { name: 'Move down: Is there a pool?' }),
    );
    await waitFor(() =>
      expect(reorderFaqEntries).toHaveBeenCalledWith(['b', 'a', 'c']),
    );
  });

  it('moves an entry up', async () => {
    await renderLoaded();
    fireEvent.click(
      screen.getByRole('button', { name: 'Move up: Can I vote online?' }),
    );
    await waitFor(() =>
      expect(reorderFaqEntries).toHaveBeenCalledWith(['a', 'c', 'b']),
    );
  });

  it('cannot move the first entry up or the last one down', async () => {
    await renderLoaded();
    expect(
      screen.getByRole('button', { name: 'Move up: Is there a pool?' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Move down: Can I vote online?' }),
    ).toBeDisabled();
  });

  it('deletes an entry after confirming', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await renderLoaded();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Delete FAQ entry: Where do I park?',
      }),
    );
    await waitFor(() => expect(deleteFaqEntry).toHaveBeenCalledWith('b'));
  });
});
