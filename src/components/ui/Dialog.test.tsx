import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import Dialog from './Dialog';

function DeleteConfirm({ onDelete = () => {} }: { onDelete?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Delete announcement: Pool closure
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Delete announcement: Pool closure?"
        actions={
          <>
            <button type="button" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="button" onClick={onDelete}>
              Delete
            </button>
          </>
        }
      >
        It disappears from the site straight away.
      </Dialog>
    </>
  );
}

const dialog = () =>
  document.querySelector('dialog') as HTMLDialogElement | null;

describe('Dialog', () => {
  it('renders a closed native dialog until it is opened', () => {
    render(<DeleteConfirm />);
    expect(dialog()).not.toBeNull();
    expect(dialog()).not.toHaveAttribute('open');
  });

  it('opens, named by its title, and closes again from its own button', () => {
    render(<DeleteConfirm />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Delete announcement: Pool closure' }),
    );
    expect(dialog()).toHaveAttribute('open');
    expect(
      screen.getByRole('dialog', {
        name: 'Delete announcement: Pool closure?',
      }),
    ).toHaveTextContent('It disappears from the site straight away.');

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(dialog()).not.toHaveAttribute('open');
  });

  it('tells its owner when the browser closes it, as Escape does', () => {
    render(<DeleteConfirm />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Delete announcement: Pool closure' }),
    );
    // Escape on a modal dialog fires `cancel`, then closes it and fires
    // `close`; the owner's state must follow.
    dialog()!.removeAttribute('open');
    fireEvent(dialog()!, new Event('close'));
    // Only if the owner heard the close does its state reopen the dialog.
    fireEvent.click(
      screen.getByRole('button', { name: 'Delete announcement: Pool closure' }),
    );
    expect(dialog()).toHaveAttribute('open');
  });

  it('opens as a modal where the browser supports it', () => {
    const showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    });
    const close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    });
    Object.assign(HTMLDialogElement.prototype, { showModal, close });
    try {
      render(<DeleteConfirm />);
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Delete announcement: Pool closure',
        }),
      );
      expect(showModal).toHaveBeenCalledTimes(1);
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(close).toHaveBeenCalledTimes(1);
    } finally {
      delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>)
        .showModal;
      delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>).close;
    }
  });
});
