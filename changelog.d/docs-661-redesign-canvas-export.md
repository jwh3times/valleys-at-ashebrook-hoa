### Changed

- The design reference in `design/` is now the planned redesign ("City of Oaks through the
  seasons"), exported from its Claude Design canvas: one `.dc.html` per artboard, the canvas index
  `canvas.json`, and a `design/README.md` on reading and re-exporting it. It replaces the original
  mockup, which remains in git history. Nothing in `design/` is built or served, so the site itself
  does not change. Prettier now skips `design/` so a re-export stays byte-identical to the canvas.
