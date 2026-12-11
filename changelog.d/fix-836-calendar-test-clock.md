### Fixed

- The `/calendar` linked-meeting test no longer fails when it runs in a minute ending in 9 (such as 10:59 AM Eastern). It read the page's "Association Calendar as of" time as the meeting's own "9 AM"; it now checks only the calendar below that line, with the check time fixed so the old mistake fails every run (#836).
