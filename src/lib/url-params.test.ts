import { afterEach, describe, expect, it } from 'vitest';
import { replaceSearchParam } from './url-params';

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('replaceSearchParam', () => {
  it('sets and removes a parameter, keeping the others and the fragment', () => {
    window.history.replaceState(null, '', '/admin/meetings?lot=7#top');
    replaceSearchParam('edit', 'meeting-1');
    expect(window.location.search).toBe('?lot=7&edit=meeting-1');
    expect(window.location.hash).toBe('#top');
    replaceSearchParam('edit', null);
    expect(window.location.search).toBe('?lot=7');
  });

  it('writes an empty value as a bare key, as the ?new URL reads (#748)', () => {
    window.history.replaceState(null, '', '/admin/announcements');
    replaceSearchParam('new', '');
    expect(window.location.search).toBe('?new');
  });

  it('keeps a bare key bare when another parameter changes', () => {
    window.history.replaceState(null, '', '/admin/announcements?new');
    replaceSearchParam('q', 'pool party');
    expect(window.location.search).toBe('?new&q=pool+party');
    replaceSearchParam('q', null);
    expect(window.location.search).toBe('?new');
  });

  it('adds no history entry', () => {
    window.history.replaceState(null, '', '/admin/announcements');
    const before = window.history.length;
    replaceSearchParam('new', '');
    replaceSearchParam('visible', 'board');
    expect(window.history.length).toBe(before);
  });
});
