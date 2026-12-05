### Changed

- `SECURITY.md` no longer says `npm run lint:fixtures` checks the whole tracked tree. It now names
  the two paths the lint skips, `package-lock.json` and the exported design canvas in `design/`,
  which is checked by hand on each re-export, and says the lint catches emails and phone numbers,
  not names. The Doc map now updates `SECURITY.md` when the lint's scope changes. No change to the
  site itself.
