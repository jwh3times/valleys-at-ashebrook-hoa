import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useEffect, useLayoutEffect, useState } from 'react';
import {
  EditParamNotice,
  RECORD_NOT_FOUND,
  useEditParam,
} from './useEditParam';
import { useNewParam } from './useSearchParam';

// The URL has to change in the same commit as the screen (#901). Written in a
// passive effect it changed a task later, and a panel test that read the URL
// as soon as the screen changed failed whenever that task ran late. Each
// harness records the URL while its commit is applied, so a write that comes
// later fails here every time, on a fast machine too.

const NO_RECORDS: { id: string }[] = [];
let urlAtCommit: string | null;

beforeEach(() => {
  urlAtCommit = null;
});

/** Records the URL in the commit that first makes `shown` true. */
function useUrlAtCommit(shown: boolean) {
  useLayoutEffect(() => {
    if (shown) urlAtCommit = window.location.search;
  }, [shown]);
}

function MissingRecordPanel() {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    void Promise.resolve().then(() => setLoading(false));
  }, []);
  const notice = useEditParam({
    items: NO_RECORDS,
    loading,
    loadFailed: false,
    editingId: null,
    open: () => {},
  });
  useUrlAtCommit(notice !== '');
  return <EditParamNotice notice={notice} />;
}

function CreatePanel() {
  const [creating, setCreating] = useState(false);
  useNewParam({ creating, openNew: () => setCreating(true) });
  useEffect(() => {
    if (!creating) return;
    // The save that closes the form finishes outside any event handler.
    const save = setTimeout(() => setCreating(false), 0);
    return () => clearTimeout(save);
  }, [creating]);
  const [opened, setOpened] = useState(false);
  if (creating && !opened) setOpened(true);
  const closed = opened && !creating;
  useUrlAtCommit(closed);
  return closed ? <p>Saved</p> : null;
}

describe('the admin panels’ URL state (#901)', () => {
  it('has dropped an unknown ?edit= by the time the notice shows', async () => {
    window.history.replaceState(null, '', '/admin/resolutions?edit=gone&q=a');
    render(<MissingRecordPanel />);
    expect(await screen.findByText(RECORD_NOT_FOUND)).toBeInTheDocument();
    expect(urlAtCommit).toBe('?q=a');
  });

  it('has dropped ?new by the time the create form closes', async () => {
    window.history.replaceState(null, '', '/admin/resolutions?new&q=a');
    render(<CreatePanel />);
    expect(await screen.findByText('Saved')).toBeInTheDocument();
    expect(urlAtCommit).toBe('?q=a');
  });
});
