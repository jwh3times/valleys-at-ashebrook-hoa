### Added

- A hero photo for the home page (#742). In Site Settings, a board admin can upload a photo of the
  entrance sign and turn on "Show the hero photo on the home page". With it on, home shows the
  photo in place of the seasonal drawing, with "Photo by …" when a credit is given and the eyebrow
  "Raleigh, North Carolina", by day and at dusk alike. With it on and no photo stored, home keeps
  the seasonal hero.
  - The upload takes a JPEG, PNG, WebP or HEIC photo of at most 20 MB and at least 1,200 pixels
    wide, shows a preview, and needs alt text (prefilled with "The Valleys at Ashebrook entrance
    sign") and a tick confirming the photographer's permission, which is not stored.
  - The site keeps only resized copies, 400, 800 and 1,200 pixels wide in AVIF and WebP, with
    location and camera data removed. The original is never kept. A photo that cannot be converted
    leaves the current one in place.
  - The alt text and credit can be changed without a new upload. "Remove hero photo" deletes the
    copies at once and leaves the switch as it was, so home goes back to the seasonal hero.
  - The copies are served from `/media/hero/`, only while that photo is the stored one.
