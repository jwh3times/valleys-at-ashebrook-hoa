import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import QueueDialog from './QueueDialog';

function renderDialog(busy: boolean) {
  const onCancel = vi.fn();
  render(
    <QueueDialog
      title="Refuse request"
      confirmLabel="Refuse"
      busy={busy}
      onConfirm={() => {}}
      onCancel={onCancel}
    >
      <label>
        Reason (the owner sees this)
        <textarea />
      </label>
    </QueueDialog>,
  );
  return { onCancel, reason: screen.getByLabelText(/Reason/) };
}

describe('QueueDialog', () => {
  it('cancels on Escape, and keeps the browser from closing the dialog itself', () => {
    const { onCancel, reason } = renderDialog(false);
    // fireEvent answers false when the handler prevented the default, which
    // in a browser is the native dialog's own cancel and close.
    expect(fireEvent.keyDown(reason, { key: 'Escape' })).toBe(false);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('stays open on Escape while busy, the browser kept from closing it too', () => {
    const { onCancel, reason } = renderDialog(true);
    expect(fireEvent.keyDown(reason, { key: 'Escape' })).toBe(false);
    expect(onCancel).not.toHaveBeenCalled();
    expect(
      screen.getByRole('dialog', { name: 'Refuse request' }),
    ).toBeInTheDocument();
  });

  it('disables Cancel while the decision saves', () => {
    renderDialog(true);
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  });

  it('offers Cancel when no decision is saving', () => {
    renderDialog(false);
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
  });
});
