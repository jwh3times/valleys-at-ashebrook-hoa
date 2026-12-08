### Fixed

- `npm run test:pages -- -g "<name>"` now runs the test named, even when the name contains spaces or a character such as `|` or `^`. The script used to rejoin its arguments through a shell, which split the name and ran no tests.
