### Removed

- The announcements table's old `date` column (#795). Since 2.14.0 an announcement's date is its
  Publish Day, and the old column was kept, unread, only so that release's migration could be
  applied before its code deployed. Migration `0049` drops it; nothing on the site changes.
