### Changed

- The browser tab icon is the site's navy diamond mark, the one beside the name in the header,
  instead of the green house left from the first scaffold. In a dark browser theme it gains a light
  outline so it stays visible on a dark tab bar.

### Added

- Saving the site to an iPhone or Android home screen shows the diamond mark instead of a
  screenshot or a blank tile, through a 180px `apple-touch-icon.png` and a web manifest with 192px
  and 512px icons. The manifest names the site "The Valleys at Ashebrook", which holds in both
  resident and official mode. Browsers that ask for `/favicon.ico` get a 16, 32 and 48px icon.
