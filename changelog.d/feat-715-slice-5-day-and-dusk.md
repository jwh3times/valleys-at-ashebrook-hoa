### Added

- Visitors can choose day or dusk with the sun and moon button in the header, beside the account
  links at every width, phone included. It works without JavaScript; with it the page switches at
  once, with no reload, and keyboard focus moves to the button that switches back. The choice is
  remembered on this device for a year. While a choice is saved, the footer offers "Use device
  setting", which goes back to following the device. With no choice saved, the site follows the
  device's light or dark setting, as before.
- `POST /api/preferences/color-scheme` saves or clears the choice for anonymous callers. It answers
  `503` while the site is frozen, `403` to another origin, `415` to anything but a form body, and
  `400` to a value other than `light`, `dark` or `system`. Without JavaScript it sends the browser
  back to the page it came from, never to another site. The choice is one cookie and nothing else;
  no account or database row holds it.

### Changed

- Pages open in the chosen scheme from their first paint, with no flash of the other one. The
  browser toolbar colour on phones matches the header in day and in dusk.
- The verification challenge on Verify Your Property matches the scheme on screen.
- Pages always print in day.
- The privacy page names the new cookie: "A third remembers whether you chose day or dusk, for up
  to a year, and holds nothing else."
