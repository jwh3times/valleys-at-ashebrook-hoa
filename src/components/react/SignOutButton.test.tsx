import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

vi.mock('../../lib/auth-client', () => ({
  authClient: { signOut: vi.fn().mockResolvedValue(undefined) },
}));

import SignOutButton from './SignOutButton';
import { authClient } from '../../lib/auth-client';

describe('SignOutButton', () => {
  const realLocation = window.location;
  const assign = vi.fn();
  beforeEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { assign },
    });
  });
  afterEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: realLocation,
    });
    vi.clearAllMocks();
  });

  it('signs the user out and navigates home so the chrome re-renders', async () => {
    render(<SignOutButton className="btn btn--quiet" />);
    // Styled by the class its caller passes, for where it sits.
    expect(screen.getByRole('button', { name: /sign out/i })).toHaveClass(
      'btn',
      'btn--quiet',
    );
    fireEvent.click(screen.getByRole('button', { name: /sign out/i }));
    await waitFor(() => expect(authClient.signOut).toHaveBeenCalled());
    expect(assign).toHaveBeenCalledWith('/');
  });
});
