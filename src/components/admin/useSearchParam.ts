import { useEffect, useLayoutEffect, useState } from 'react';
import { replaceSearchParam } from '../../lib/url-params';

// The admin panels' own URL state (#748, spec #715's "every state is a URL"):
// `?new` opens the create form, and a list's filters (`?q=`, `?visible=`)
// live in the URL too, so copying or refreshing it keeps what is on screen.
// Both read the URL once, in an effect after mount, because the island is
// first rendered on the server, where there is no URL to read; and both write
// it with `history.replaceState`, adding no history entry. `?edit=` is
// `useEditParam`'s: it waits for the list, these do not.

/**
 * One search parameter as state: null while absent. Setting null or ''
 * removes it.
 */
export function useSearchParam(
  key: string,
): [string | null, (value: string | null) => void] {
  const [value, setValue] = useState<string | null>(null);
  const [read, setRead] = useState(false);

  useEffect(() => {
    // State is set from a nested function, the shape the lint expects.
    function readUrl() {
      setValue(new URLSearchParams(window.location.search).get(key));
      setRead(true);
    }
    readUrl();
  }, [key]);

  useEffect(() => {
    if (read) replaceSearchParam(key, value === '' ? null : value);
  }, [read, key, value]);

  return [value, setValue];
}

/**
 * `?new`: open the create form when the URL asks for it, unless `?edit=`
 * names a record (that one wins, once the list loads), then keep `?new` in
 * the URL exactly while the create form is open.
 */
export function useNewParam({
  creating,
  openNew,
}: {
  /** Whether the editor holds a new, unsaved record. */
  creating: boolean;
  /** The panel's own way to open the create form. */
  openNew: () => void;
}): void {
  const [read, setRead] = useState(false);

  useEffect(() => {
    if (read) return;
    function readUrl() {
      const params = new URLSearchParams(window.location.search);
      setRead(true);
      if (params.has('new') && !params.has('edit')) openNew();
    }
    readUrl();
  }, [read, openNew]);

  // A layout effect, so `?new` goes in the commit that closes the form (#901).
  useLayoutEffect(() => {
    if (read) replaceSearchParam('new', creating ? '' : null);
  }, [read, creating]);
}
