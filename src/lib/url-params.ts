/**
 * Set `?<key>=<value>` in the current URL, or remove it for null, keeping
 * every other parameter and the fragment, without adding a history entry.
 * The admin panels keep `?new`, `?edit=`, `?q=`, `?visible=` and `?lot=` in
 * step this way (#746, #748), so copying or refreshing the URL keeps what is
 * on screen.
 *
 * An empty value is written as a bare key, `?new` rather than `?new=`, and
 * every other empty parameter stays bare too: `URLSearchParams` would add the
 * `=` back whenever any parameter changed.
 */
export function replaceSearchParam(key: string, value: string | null) {
  const url = new URL(window.location.href);
  if (value === null) url.searchParams.delete(key);
  else url.searchParams.set(key, value);
  const search = [...url.searchParams]
    .map(([k, v]) => {
      const pair = new URLSearchParams([[k, v]]).toString();
      return v === '' ? pair.slice(0, -1) : pair;
    })
    .join('&');
  url.search = search;
  if (url.href !== window.location.href)
    window.history.replaceState(window.history.state, '', url);
}
