### Changed

- Every page takes the redesign's colours and type: Bricolage Grotesque for headings, Instrument
  Sans for text and JetBrains Mono for figures, on the green, amber and warm-paper palette. No page
  was rebuilt; the slices that follow reshape them one at a time.
- The site follows the device's light or dark setting. A dark device now gets the dusk colours,
  and every page passes the AA contrast scan in both. Reduced motion turns the site's transitions
  off. The control to choose a side comes with #720.
- The keyboard focus ring is a darker amber by day, and input borders are darker in both schemes,
  so both reach 3:1 against what they sit on. Footer links are underlined.
- The colours live in one token file, `src/styles/tokens.css`, each written once as a day and dusk
  pair; the old stylesheet is now `src/styles/legacy.css`, the lowest cascade layer, until the
  redesign retires it.

### Removed

- Pages no longer load fonts from Google Fonts: the fonts are served from the site, so Google no
  longer receives a visitor's IP address, and `/privacy` (effective 3 December 2026) says so. The
  Content-Security-Policy no longer allows Google's font hosts.
