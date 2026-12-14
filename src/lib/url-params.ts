/**
 * Set `?<key>=<value>` in the current URL, or remove it for null, keeping
 * every other parameter and the fragment, without adding a history entry.
 * The admin panels keep `?edit=` and `?lot=` in step this way (#746), so
 * copying or refreshing the URL keeps what is on screen.
 */
export function replaceSearchParam(key: string, value: string | null) {
  const url = new URL(window.location.href);
  if (value === null) url.searchParams.delete(key);
  else url.searchParams.set(key, value);
  if (url.href !== window.location.href)
    window.history.replaceState(window.history.state, '', url);
}
