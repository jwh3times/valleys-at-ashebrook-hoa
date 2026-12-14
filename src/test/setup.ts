import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  // Admin panels keep `?edit=` and `?lot=` in the URL (#746); a test must
  // not start on the URL the one before it left.
  if (typeof window !== 'undefined') window.history.replaceState(null, '', '/');
});
