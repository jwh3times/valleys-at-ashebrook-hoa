import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import CategoryBadge from './CategoryBadge';

describe('CategoryBadge', () => {
  it('names each announcement category', () => {
    render(
      <>
        <CategoryBadge category="meetings" />
        <CategoryBadge category="forms" />
        <CategoryBadge category="community" />
        <CategoryBadge category="general" />
      </>,
    );
    for (const label of ['Meetings', 'Forms', 'Community', 'General']) {
      expect(screen.getByText(label)).toHaveClass('badge', 'category-badge');
    }
  });
});
