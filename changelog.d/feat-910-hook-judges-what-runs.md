### Changed

- The production-confirmation hook asks about what a command runs, not what it mentions (#910).
  Listing, reading or searching files, reading GitHub issues and pull requests, and npm package
  queries no longer ask when they name a Cloudflare tool or an operator script. Installing a package
  named after one answers only to the install-script rule.
- Beside such a read, a program handed a variable, a substitution or piped input still asks, because
  that may be the tool the read named. The hook lists the programs known to take only data, such as
  `echo` and most `git` commands.
- A loop over npm scripts, in Bash or PowerShell, is judged by the names in its list. It asks when
  one of them would ask on its own, when the list is computed, or when the loop's variable may
  change.

### Security

- `wrangler d1 export` asks unless it is given `--local`. The hook used to pass a remote export of
  the production database as read-only (#910).
- In PowerShell, `npm run` with a computed script name asks when the name is a quoted `$(...)` or
  only partly a variable.
