import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../../lib/admin', () => ({
  fetchDuesSettings: vi.fn(),
  saveDues: vi.fn(),
}));

import * as admin from '../../lib/admin';
import DuesManager from './DuesManager';

const mocked = vi.mocked(admin);

beforeEach(() => {
  vi.resetAllMocks();
  mocked.fetchDuesSettings.mockResolvedValue({
    amount: '$125',
    dueDate: '2027-01-01',
    notes: '',
    paymentOptions: [
      { label: 'Pay by check', details: 'Mail a check.', url: '' },
    ],
  });
  mocked.saveDues.mockResolvedValue(undefined);
});

describe('DuesManager', () => {
  it('names a remove action with its payment option', async () => {
    render(<DuesManager />);

    expect(
      await screen.findByRole('button', {
        name: 'Remove payment option: Pay by check',
      }),
    ).toBeInTheDocument();
  });

  it('titles the panel Dues, as the sidebar does, with each way to pay a group of its own', async () => {
    render(<DuesManager />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Dues' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('group', { name: 'Pay by check' }),
    ).toBeInTheDocument();
  });

  it('takes focus to a new option’s label, and back to Add option when one is removed', async () => {
    const user = userEvent.setup();
    render(<DuesManager />);
    const add = await screen.findByRole('button', { name: 'Add option' });

    await user.click(add);
    expect(screen.getByRole('group', { name: 'Option 2' })).toBeInTheDocument();
    expect(document.getElementById('dues-option-1-label')).toHaveFocus();

    await user.click(
      screen.getByRole('button', { name: 'Remove payment option: option 2' }),
    );
    expect(screen.queryByRole('group', { name: 'Option 2' })).toBeNull();
    expect(add).toHaveFocus();
  });

  it('saves the form whole, dropping an option left blank', async () => {
    const user = userEvent.setup();
    render(<DuesManager />);
    await user.click(await screen.findByRole('button', { name: 'Add option' }));
    await user.click(
      screen.getByRole('button', { name: 'Save dues information' }),
    );

    await waitFor(() =>
      expect(mocked.saveDues).toHaveBeenCalledWith({
        amount: '$125',
        dueDate: '2027-01-01',
        notes: '',
        paymentOptions: [
          { label: 'Pay by check', details: 'Mail a check.', url: '' },
        ],
      }),
    );
    expect(
      await screen.findByText('Dues information saved.'),
    ).toBeInTheDocument();
  });

  it('says a failed save is a failure', async () => {
    const user = userEvent.setup();
    mocked.saveDues.mockRejectedValue(new Error('D1 unavailable'));
    render(<DuesManager />);
    await user.click(
      await screen.findByRole('button', { name: 'Save dues information' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Error: D1 unavailable',
    );
  });
});
