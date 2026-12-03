import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import EmptyState from './EmptyState';

describe('EmptyState', () => {
  it('says what is missing and offers the one next step', () => {
    render(
      <EmptyState
        title="No announcements in this category yet"
        action={<a href="/announcements">See every announcement</a>}
      >
        Check back soon.
      </EmptyState>,
    );
    expect(
      screen.getByText('No announcements in this category yet'),
    ).toHaveClass('empty-state__title');
    expect(screen.getByText('Check back soon.')).toHaveClass(
      'empty-state__body',
    );
    const link = screen.getByRole('link', { name: 'See every announcement' });
    expect(link).toHaveAttribute('href', '/announcements');
    expect(link.closest('.empty-state__action')).not.toBeNull();
  });

  it('keeps its illustration out of the accessibility tree', () => {
    const { container } = render(<EmptyState title="Nothing yet" />);
    expect(container.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(screen.getByText('Nothing yet')).toHaveClass('empty-state__title');
    expect(container.querySelector('.empty-state__body')).toBeNull();
    expect(container.querySelector('.empty-state__action')).toBeNull();
  });
});
