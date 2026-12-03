import { describe, it, expect, vi, type Mock } from 'vitest';
import { StrictMode, useState } from 'react';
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

// Gives jsdom the modal methods it lacks, then puts back whatever was there,
// so a jsdom that gains them keeps its own for the tests that follow.
function withModalSupport(
  run: (spies: { showModal: Mock; close: Mock }) => void,
) {
  const proto = HTMLDialogElement.prototype;
  const saved = {
    showModal: Object.getOwnPropertyDescriptor(proto, 'showModal'),
    close: Object.getOwnPropertyDescriptor(proto, 'close'),
  };
  const showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  const close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
  Object.assign(proto, { showModal, close });
  try {
    run({ showModal, close });
  } finally {
    for (const [name, descriptor] of Object.entries(saved)) {
      if (descriptor) Object.defineProperty(proto, name, descriptor);
      else delete (proto as unknown as Record<string, unknown>)[name];
    }
  }
}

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
    withModalSupport(({ showModal, close }) => {
      render(<DeleteConfirm />);
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Delete announcement: Pool closure',
        }),
      );
      expect(showModal).toHaveBeenCalledTimes(1);
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(close).toHaveBeenCalledTimes(1);
    });
  });

  it('opens once when it starts open, even when React runs effects twice', () => {
    withModalSupport(({ showModal }) => {
      render(
        <StrictMode>
          <Dialog open onClose={() => {}} title="Leave this page?" />
        </StrictMode>,
      );
      expect(dialog()).toHaveAttribute('open');
      expect(showModal).toHaveBeenCalledTimes(1);
    });
  });
});
