// The in-page anchors a list row carries (#723), which Site Search and
// shared links point at: `/announcements#a-<id>` and
// `/resolutions#r-<number>`.
import { describe, expect, it } from 'vitest';
import { announcementAnchor, resolutionAnchor } from '../../src/lib/anchors';

describe('list anchors', () => {
  it('names an announcement by its id', () => {
    expect(announcementAnchor('ann-42')).toBe('a-ann-42');
  });

  it('names a resolution by its number', () => {
    expect(resolutionAnchor('R-2026-A')).toBe('r-R-2026-A');
  });

  it('turns the spaces in a resolution number into dashes, so the id stays valid', () => {
    expect(resolutionAnchor(' 2026  Fence\tRule ')).toBe('r-2026-Fence-Rule');
  });
});
