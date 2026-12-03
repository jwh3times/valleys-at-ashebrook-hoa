import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import TierBadge from './TierBadge';

describe('TierBadge', () => {
  it('names each visibility tier the way the canvas does', () => {
    render(
      <>
        <TierBadge tier="public" />
        <TierBadge tier="homeowner" />
        <TierBadge tier="board" />
      </>,
    );
    expect(screen.getByText('Everyone')).toHaveClass(
      'tier-badge',
      'tier-badge--public',
    );
    expect(screen.getByText('Homeowners')).toHaveClass('tier-badge--homeowner');
    expect(screen.getByText('Board')).toHaveClass('tier-badge--board');
  });
});
