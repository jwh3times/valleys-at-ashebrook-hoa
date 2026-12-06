// The home hero's season (#727, decided on #673): read from the Association
// Day on every request, so the hero turns on the right day in Raleigh.

export const SEASONS = ['spring', 'summer', 'fall', 'winter'] as const;
export type Season = (typeof SEASONS)[number];

/**
 * The hero's eyebrow, by season and scheme, as HeroSeasons on Main.dc.html
 * draws it: dusk names the evening where the season has one.
 */
export const HERO_EYEBROW: Record<Season, { day: string; dusk: string }> = {
  spring: {
    day: 'Dogwood season in the City of Oaks',
    dusk: 'Dogwood season in the City of Oaks',
  },
  summer: {
    day: 'Summer in the City of Oaks',
    dusk: 'Summer nights in the City of Oaks',
  },
  fall: {
    day: 'Fall in the City of Oaks',
    dusk: 'Fall evenings in the City of Oaks',
  },
  winter: {
    day: 'Winter in the City of Oaks',
    dusk: 'Winter in the City of Oaks',
  },
};

/**
 * The season of an Association Day (`YYYY-MM-DD`): spring is March to May,
 * summer June to August, fall September to November, winter December to
 * February.
 */
export function heroSeason(dayIso: string): Season {
  const month = Number(dayIso.slice(5, 7));
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'fall';
  return 'winter';
}
