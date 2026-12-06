import { describe, expect, it } from 'vitest';
import { heroSeason } from '../../src/lib/season';

// #727, #673: the hero's season comes from the Association Day, by month:
// spring is March to May, summer June to August, fall September to November,
// winter December to February.
describe('heroSeason', () => {
  it.each([
    ['2026-03-01', 'spring'],
    ['2026-05-31', 'spring'],
    ['2026-06-01', 'summer'],
    ['2026-08-31', 'summer'],
    ['2026-09-01', 'fall'],
    ['2026-11-30', 'fall'],
    ['2026-12-01', 'winter'],
    ['2027-01-15', 'winter'],
    ['2028-02-29', 'winter'],
  ])('reads %s as %s', (day, season) => {
    expect(heroSeason(day)).toBe(season);
  });
});
