### Added

- The Community Calendar keeps working when Google's Calendar API can't be read (#738). The
  Worker then reads the Association Calendar's public calendar feed instead, so `/calendar` and the
  home calendar stay current, and the "as of" line still shows when the copy was last refreshed.
  Each refresh that had to use the feed still fails in the Cloudflare dashboard, so a broken or
  missing API key is noticed. If the feed can't be read either, the last good copy stays.

### Changed

- A calendar ID set without its API key now shows the Association Calendar from the public feed,
  where before the page said the calendar couldn't be loaded. Every refresh still reports the
  missing key as a failure until the secret is set.
