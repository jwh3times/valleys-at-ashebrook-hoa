### Changed

- The test for migration `0018` (meeting approval links) stops at `0018` instead of running every
  later migration first, so a later change to the `meetings` table cannot break it (#922).
