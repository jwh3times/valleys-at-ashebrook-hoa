import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import StatusBadge from './StatusBadge';

describe('StatusBadge', () => {
  it('shows the state in words beside a dot, so colour is never the only cue', () => {
    const { container } = render(
      <StatusBadge tone="danger">Overdue</StatusBadge>,
    );
    const badge = screen.getByText('Overdue');
    expect(badge).toHaveClass('status-badge', 'status-badge--danger');
    const dot = container.querySelector('.status-badge__dot');
    expect(dot).not.toBeNull();
    expect(dot).toHaveAttribute('aria-hidden', 'true');
  });

  it('is neutral unless told otherwise', () => {
    render(<StatusBadge>Draft</StatusBadge>);
    expect(screen.getByText('Draft')).toHaveClass('status-badge--neutral');
  });
});
