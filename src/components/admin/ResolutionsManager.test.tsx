import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ResolutionsManager from './ResolutionsManager';
import * as admin from '../../lib/admin';
import { RESOLUTION_STATUSES } from '../../lib/types';
import type { MotionOption, ResolutionDetail } from '../../lib/types';

vi.mock('../../lib/admin');

const mocked = vi.mocked(admin);

beforeEach(() => {
  vi.resetAllMocks();
  // The motion picker reads every motion in the archive on mount (#237) —
  // default to none so tests that don't care about the picker aren't forced
  // to mock it.
  mocked.fetchAllMotions.mockResolvedValue([]);
  // The panel keeps ?new, ?edit=, ?q= and ?status= in the URL (#750).
  window.history.replaceState(null, '', '/admin/resolutions');
});

function resolution(
  overrides: Partial<ResolutionDetail> = {},
): ResolutionDetail {
  return {
    id: 'r1',
    number: '2024-01',
    title: 'Pool Hours',
    status: 'draft',
    visibility: 'board',
    effectiveDate: null,
    bodyMd: 'Pool hours are 9am-9pm.',
    adoptedByMotionId: null,
    supersedesId: null,
    supersededByNumber: null,
    chain: [],
    ...overrides,
  };
}

// The one motion the picker tests below offer, in the flat shape
// `fetchAllMotions` returns. It labels itself "2026-09-14 — Approve the
// budget"; the tests match on that text.
function motionOption(overrides: Partial<MotionOption> = {}): MotionOption {
  return {
    id: 'mo1',
    meetingId: 'm1',
    date: '2026-09-14',
    sequence: 1,
    text: 'Approve the budget',
    ...overrides,
  };
}

describe('ResolutionsManager', () => {
  it('shows an empty state when no resolutions exist', async () => {
    mocked.fetchResolutions.mockResolvedValue([]);
    render(<ResolutionsManager />);
    expect(await screen.findByText(/no resolutions yet/i)).toBeInTheDocument();
  });

  it('groups resolutions by status with in-force first', async () => {
    mocked.fetchResolutions.mockResolvedValue([
      resolution({ id: 'r-draft', number: '2024-04', status: 'draft' }),
      resolution({ id: 'r-repealed', number: '2024-03', status: 'repealed' }),
      resolution({
        id: 'r-superseded',
        number: '2024-02',
        status: 'superseded',
        supersededByNumber: '2024-05',
      }),
      resolution({
        id: 'r-inforce',
        number: '2024-05',
        status: 'in_force',
        effectiveDate: '2024-05-01',
      }),
    ]);
    render(<ResolutionsManager />);
    await screen.findByText('2024-05 — Pool Hours');

    // One row per resolution, in force first and drafts last, each saying
    // its status (#750: the table replaced the grouped list's headings).
    expect(
      screen
        .getAllByRole('row')
        .slice(1)
        .map((row) => {
          const cells = within(row).getAllByRole('cell');
          return [
            within(row).getByRole('rowheader').firstChild?.textContent,
            cells[0].textContent?.replace('Status', '').trim(),
          ];
        }),
    ).toEqual([
      ['2024-05', 'In force'],
      ['2024-02', 'Superseded'],
      ['2024-03', 'Repealed'],
      ['2024-04', 'Draft'],
    ]);
    expect(screen.getByText('Superseded by 2024-05')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Edit resolution: 2024-04' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Adopt resolution: 2024-04' }),
    ).toBeInTheDocument();
  });

  it('adds a draft and reloads', async () => {
    mocked.fetchResolutions.mockResolvedValue([]);
    mocked.saveResolution.mockResolvedValue(undefined);
    render(<ResolutionsManager />);
    await screen.findByText(/no resolutions yet/i);

    await userEvent.click(
      screen.getByRole('button', { name: 'New resolution' }),
    );
    await userEvent.type(screen.getByLabelText(/^number$/i), '2024-01');
    await userEvent.type(screen.getByLabelText(/^title$/i), 'Pool Hours');
    await userEvent.type(
      screen.getByLabelText(/^text$/i),
      'Pool hours are 9am-9pm.',
    );
    await userEvent.click(
      screen.getByRole('button', { name: /add resolution/i }),
    );

    await waitFor(() =>
      expect(mocked.saveResolution).toHaveBeenCalledWith(
        {
          number: '2024-01',
          title: 'Pool Hours',
          bodyMd: 'Pool hours are 9am-9pm.',
          effectiveDate: null,
          visibility: 'board',
        },
        undefined,
      ),
    );
    expect(await screen.findByText(/resolution added/i)).toBeInTheDocument();
  });

  it('adopting a draft calls adoptResolution with the effective date', async () => {
    mocked.fetchResolutions.mockResolvedValue([
      resolution({ id: 'r1', number: '2024-01', status: 'draft' }),
    ]);
    mocked.adoptResolution.mockResolvedValue(undefined);
    render(<ResolutionsManager />);
    await screen.findByText(/2024-01/);

    await userEvent.click(
      screen.getByRole('button', { name: /adopt resolution:/i }),
    );
    const effectiveDate = await screen.findByLabelText(/^effective date$/i);
    await userEvent.type(effectiveDate, '2026-09-01');
    await userEvent.click(
      screen.getByRole('button', { name: /confirm adopt/i }),
    );

    await waitFor(() =>
      expect(mocked.adoptResolution).toHaveBeenCalledWith(
        'r1',
        '2026-09-01',
        undefined,
      ),
    );
    expect(await screen.findByText(/resolution adopted/i)).toBeInTheDocument();
  });

  it('superseding calls supersedeResolution with the predecessor id', async () => {
    mocked.fetchResolutions.mockResolvedValue([
      resolution({ id: 'r-draft', number: '2024-02', status: 'draft' }),
      resolution({
        id: 'r-old',
        number: '2024-01',
        title: 'Old Pool Hours',
        status: 'in_force',
        effectiveDate: '2023-01-01',
      }),
    ]);
    mocked.supersedeResolution.mockResolvedValue(undefined);
    render(<ResolutionsManager />);
    await screen.findByText(/2024-02/);

    await userEvent.click(
      screen.getByRole('button', { name: /supersede resolution:/i }),
    );
    await userEvent.selectOptions(
      screen.getByLabelText(/^supersedes$/i),
      'r-old',
    );
    await userEvent.type(
      screen.getByLabelText(/^effective date$/i),
      '2026-09-01',
    );
    await userEvent.click(
      screen.getByRole('button', { name: /confirm supersede/i }),
    );

    await waitFor(() =>
      expect(mocked.supersedeResolution).toHaveBeenCalledWith(
        'r-draft',
        'r-old',
        '2026-09-01',
        undefined,
      ),
    );
    expect(await screen.findByText(/now in force/i)).toBeInTheDocument();
  });

  it('repealing asks for confirmation and calls repealResolution', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    mocked.fetchResolutions.mockResolvedValue([
      resolution({
        id: 'r1',
        number: '2024-01',
        status: 'in_force',
        effectiveDate: '2024-01-01',
      }),
    ]);
    mocked.repealResolution.mockResolvedValue(undefined);
    render(<ResolutionsManager />);
    await screen.findByText('2024-01 — Pool Hours');

    await userEvent.click(
      screen.getByRole('button', { name: /repeal 2024-01/i }),
    );

    expect(confirmSpy).toHaveBeenCalled();
    await waitFor(() =>
      expect(mocked.repealResolution).toHaveBeenCalledWith('r1'),
    );
    expect(await screen.findByText(/resolution repealed/i)).toBeInTheDocument();
    confirmSpy.mockRestore();
  });

  it('declining the delete confirmation does not call deleteResolution', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    mocked.fetchResolutions.mockResolvedValue([
      resolution({ id: 'r1', number: '2024-01', status: 'draft' }),
    ]);
    render(<ResolutionsManager />);
    await screen.findByText(/2024-01/);

    await userEvent.click(
      screen.getByRole('button', { name: /delete 2024-01/i }),
    );

    expect(confirmSpy).toHaveBeenCalled();
    expect(mocked.deleteResolution).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });

  it('surfaces the 409 text when adopting an already-in-force resolution', async () => {
    mocked.fetchResolutions.mockResolvedValue([
      resolution({ id: 'r1', number: '2024-01', status: 'draft' }),
    ]);
    mocked.adoptResolution.mockRejectedValue(
      new Error('Resolution is not a draft'),
    );
    render(<ResolutionsManager />);
    await screen.findByText(/2024-01/);

    await userEvent.click(
      screen.getByRole('button', { name: /adopt resolution:/i }),
    );
    await userEvent.type(
      await screen.findByLabelText(/^effective date$/i),
      '2026-09-01',
    );
    await userEvent.click(
      screen.getByRole('button', { name: /confirm adopt/i }),
    );

    expect(await screen.findByText(/not a draft/i)).toBeInTheDocument();
    expect(screen.queryByText(/409/)).not.toBeInTheDocument();
  });

  it('the form offers no status control', async () => {
    mocked.fetchResolutions.mockResolvedValue([]);
    render(<ResolutionsManager />);
    await screen.findByText(/no resolutions yet/i);
    await userEvent.click(
      screen.getByRole('button', { name: 'New resolution' }),
    );

    const form = screen
      .getByRole('button', { name: /^add resolution$/i })
      .closest('form') as HTMLElement;
    expect(within(form).queryByLabelText(/status/i)).not.toBeInTheDocument();
    expect(within(form).queryByText(/^status$/i)).not.toBeInTheDocument();

    // Guard against a status control smuggled in without a matching label:
    // no combobox in the form may offer any resolution status as an option.
    for (const select of within(form).queryAllByRole('combobox')) {
      const optionText = within(select as HTMLElement)
        .getAllByRole('option')
        .map((o) => o.textContent)
        .join(' ')
        .toLowerCase();
      for (const status of RESOLUTION_STATUSES) {
        expect(optionText).not.toContain(status.replace('_', ' '));
      }
    }
  });

  it('the motion picker lists motions from fetched meetings, and adopting with one selected calls adoptResolution with its id', async () => {
    mocked.fetchResolutions.mockResolvedValue([
      resolution({ id: 'r1', number: '2024-01', status: 'draft' }),
    ]);
    mocked.fetchAllMotions.mockResolvedValue([motionOption()]);
    mocked.adoptResolution.mockResolvedValue(undefined);
    render(<ResolutionsManager />);
    await screen.findByText('2024-01 — Pool Hours');

    await userEvent.click(
      screen.getByRole('button', { name: /adopt resolution:/i }),
    );
    const motionSelect = await screen.findByLabelText(/^motion \(optional\)$/i);
    await screen.findByRole('option', {
      name: '2026-09-14 — Approve the budget',
    });
    await userEvent.selectOptions(motionSelect, 'mo1');
    await userEvent.type(
      screen.getByLabelText(/^effective date$/i),
      '2026-09-01',
    );
    await userEvent.click(
      screen.getByRole('button', { name: /confirm adopt/i }),
    );

    await waitFor(() =>
      expect(mocked.adoptResolution).toHaveBeenCalledWith(
        'r1',
        '2026-09-01',
        'mo1',
      ),
    );
  });

  it('adopting with no motion selected calls adoptResolution with undefined, not empty string', async () => {
    mocked.fetchResolutions.mockResolvedValue([
      resolution({ id: 'r1', number: '2024-01', status: 'draft' }),
    ]);
    mocked.fetchAllMotions.mockResolvedValue([motionOption()]);
    mocked.adoptResolution.mockResolvedValue(undefined);
    render(<ResolutionsManager />);
    await screen.findByText('2024-01 — Pool Hours');

    await userEvent.click(
      screen.getByRole('button', { name: /adopt resolution:/i }),
    );
    // Wait for the picker to finish loading so its default ("— no motion —")
    // is the settled value, not a race against the fetch.
    await screen.findByRole('option', {
      name: '2026-09-14 — Approve the budget',
    });
    await userEvent.type(
      screen.getByLabelText(/^effective date$/i),
      '2026-09-01',
    );
    await userEvent.click(
      screen.getByRole('button', { name: /confirm adopt/i }),
    );

    await waitFor(() =>
      expect(mocked.adoptResolution).toHaveBeenCalledWith(
        'r1',
        '2026-09-01',
        undefined,
      ),
    );
    const [, , motionArg] = mocked.adoptResolution.mock.calls[0];
    expect(motionArg).not.toBe('');
  });

  // The picker's own failure is surfaced rather than swallowed: without the
  // motion list the adopt/supersede forms still render, and a board member
  // who cannot see why a motion is missing would submit an adoption with no
  // citation. Untested while this was a fan-out; the bulk read (#237) is the
  // moment to pin it.
  it('reports an error when the motion list fails to load', async () => {
    mocked.fetchResolutions.mockResolvedValue([
      resolution({ id: 'r1', number: '2024-01', status: 'draft' }),
    ]);
    mocked.fetchAllMotions.mockRejectedValue(new Error('network is down'));
    render(<ResolutionsManager />);
    expect(await screen.findByText(/network is down/i)).toBeInTheDocument();
  });

  // #237: the picker used to fan out — the meeting list, then one detail
  // fetch per meeting with motions — on every mount. It is one request now,
  // and stays one however many meetings the archive holds.
  it('populates the motion picker from a single bulk read', async () => {
    mocked.fetchResolutions.mockResolvedValue([
      resolution({ id: 'r1', number: '2024-01', status: 'draft' }),
    ]);
    mocked.fetchAllMotions.mockResolvedValue([
      motionOption(),
      motionOption({
        id: 'mo2',
        meetingId: 'm2',
        date: '2026-10-12',
        text: 'Approve the reserve study',
      }),
    ]);
    render(<ResolutionsManager />);
    await screen.findByText('2024-01 — Pool Hours');

    await userEvent.click(
      screen.getByRole('button', { name: /adopt resolution:/i }),
    );
    await screen.findByRole('option', {
      name: '2026-10-12 — Approve the reserve study',
    });
    expect(
      screen.getByRole('option', { name: '2026-09-14 — Approve the budget' }),
    ).toBeInTheDocument();
    expect(mocked.fetchAllMotions).toHaveBeenCalledTimes(1);
  });

  it('the motion picker is offered for supersede too, and superseding with one selected calls supersedeResolution with its id', async () => {
    mocked.fetchResolutions.mockResolvedValue([
      resolution({ id: 'r-draft', number: '2024-02', status: 'draft' }),
      resolution({
        id: 'r-old',
        number: '2024-01',
        title: 'Old Pool Hours',
        status: 'in_force',
        effectiveDate: '2023-01-01',
      }),
    ]);
    mocked.fetchAllMotions.mockResolvedValue([motionOption()]);
    mocked.supersedeResolution.mockResolvedValue(undefined);
    render(<ResolutionsManager />);
    await screen.findByText('2024-02 — Pool Hours');

    await userEvent.click(
      screen.getByRole('button', { name: /supersede resolution:/i }),
    );
    await userEvent.selectOptions(
      screen.getByLabelText(/^supersedes$/i),
      'r-old',
    );
    const motionSelect = await screen.findByLabelText(/^motion \(optional\)$/i);
    await screen.findByRole('option', {
      name: '2026-09-14 — Approve the budget',
    });
    await userEvent.selectOptions(motionSelect, 'mo1');
    await userEvent.type(
      screen.getByLabelText(/^effective date$/i),
      '2026-09-01',
    );
    await userEvent.click(
      screen.getByRole('button', { name: /confirm supersede/i }),
    );

    await waitFor(() =>
      expect(mocked.supersedeResolution).toHaveBeenCalledWith(
        'r-draft',
        'r-old',
        '2026-09-01',
        'mo1',
      ),
    );
  });

  it('superseding with no motion selected calls supersedeResolution with undefined, not empty string', async () => {
    mocked.fetchResolutions.mockResolvedValue([
      resolution({ id: 'r-draft', number: '2024-02', status: 'draft' }),
      resolution({
        id: 'r-old',
        number: '2024-01',
        title: 'Old Pool Hours',
        status: 'in_force',
        effectiveDate: '2023-01-01',
      }),
    ]);
    mocked.fetchAllMotions.mockResolvedValue([motionOption()]);
    mocked.supersedeResolution.mockResolvedValue(undefined);
    render(<ResolutionsManager />);
    await screen.findByText('2024-02 — Pool Hours');

    await userEvent.click(
      screen.getByRole('button', { name: /supersede resolution:/i }),
    );
    await userEvent.selectOptions(
      screen.getByLabelText(/^supersedes$/i),
      'r-old',
    );
    await screen.findByRole('option', {
      name: '2026-09-14 — Approve the budget',
    });
    await userEvent.type(
      screen.getByLabelText(/^effective date$/i),
      '2026-09-01',
    );
    await userEvent.click(
      screen.getByRole('button', { name: /confirm supersede/i }),
    );

    await waitFor(() =>
      expect(mocked.supersedeResolution).toHaveBeenCalledWith(
        'r-draft',
        'r-old',
        '2026-09-01',
        undefined,
      ),
    );
    const [, , , motionArg] = mocked.supersedeResolution.mock.calls[0];
    expect(motionArg).not.toBe('');
  });

  it('a resolution with adoptedByMotionId set renders its motion reference, not a bare UUID', async () => {
    mocked.fetchResolutions.mockResolvedValue([
      resolution({
        id: 'r1',
        number: '2024-01',
        status: 'in_force',
        effectiveDate: '2024-01-01',
        adoptedByMotionId: 'mo1',
      }),
    ]);
    mocked.fetchAllMotions.mockResolvedValue([motionOption()]);
    render(<ResolutionsManager />);

    expect(
      await screen.findByText(/2026-09-14 — Approve the budget/),
    ).toBeInTheDocument();
    expect(screen.queryByText('mo1')).not.toBeInTheDocument();
  });

  it('editing an existing resolution calls saveResolution with its id', async () => {
    mocked.fetchResolutions.mockResolvedValue([
      resolution({ id: 'r1', number: '2024-01', status: 'draft' }),
    ]);
    mocked.saveResolution.mockResolvedValue(undefined);
    render(<ResolutionsManager />);
    await screen.findByText('2024-01 — Pool Hours');

    await userEvent.click(
      screen.getByRole('button', { name: /edit resolution:/i }),
    );
    const titleInput = screen.getByLabelText(/^title$/i);
    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, 'Updated Pool Hours');
    await userEvent.click(
      screen.getByRole('button', { name: /save resolution/i }),
    );

    await waitFor(() =>
      expect(mocked.saveResolution).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Updated Pool Hours' }),
        'r1',
      ),
    );
  });
});

// The Announcements layout (#750, after #748): a table, a toolbar whose
// search and status filter live in the URL, and an editor beside the table
// that opens from New resolution (`?new`), a row's Edit (`?edit=`), or a
// draft's Adopt or Supersede….
describe('ResolutionsManager layout (#750)', () => {
  const ROWS = [
    resolution({ id: 'r-draft', number: '2024-04', title: 'Parking' }),
    resolution({
      id: 'r-inforce',
      number: '2024-05',
      title: 'Pool Hours',
      status: 'in_force',
      effectiveDate: '2024-05-01',
      visibility: 'public',
    }),
  ];

  async function renderPanel() {
    mocked.fetchResolutions.mockResolvedValue(ROWS);
    render(<ResolutionsManager />);
    await screen.findByRole('rowheader', { name: /2024-05/ });
  }

  function shownNumbers() {
    return screen
      .queryAllByRole('rowheader')
      .map((cell) => cell.firstChild?.textContent);
  }

  it('heads each row with its number and title, and shows its date and audience', async () => {
    await renderPanel();
    const row = screen
      .getByRole('rowheader', { name: '2024-05 — Pool Hours' })
      .closest('tr') as HTMLElement;
    expect(within(row).getByText('May 1, 2024')).toBeInTheDocument();
    expect(within(row).getByText('Everyone')).toBeInTheDocument();
    expect(within(row).getByText('In force')).toBeInTheDocument();
  });

  it('keeps the editor closed until New resolution opens it, focus in Number', async () => {
    await renderPanel();
    expect(screen.queryByRole('form')).toBeNull();
    await userEvent.click(
      screen.getByRole('button', { name: 'New resolution' }),
    );
    expect(screen.getByRole('form')).toHaveAccessibleName('New resolution');
    expect(screen.getByLabelText(/^number$/i)).toHaveFocus();
    expect(window.location.search).toBe('?new');
  });

  it('closes from its close button and hands focus back to the row', async () => {
    await renderPanel();
    const edit = screen.getByRole('button', {
      name: 'Edit resolution: 2024-05',
    });
    await userEvent.click(edit);
    expect(screen.getByRole('form')).toHaveAccessibleName(
      'Edit resolution: 2024-05',
    );
    expect(edit.closest('tr')).toHaveAttribute('aria-current', 'true');
    expect(window.location.search).toBe('?edit=r-inforce');
    await userEvent.click(
      screen.getByRole('button', { name: 'Close the editor' }),
    );
    expect(screen.queryByRole('form')).toBeNull();
    expect(edit).toHaveFocus();
    expect(window.location.search).toBe('');
  });

  it('opens Adopt in the editor in place of the fields, and Cancel closes it', async () => {
    await renderPanel();
    await userEvent.click(
      screen.getByRole('button', { name: 'Edit resolution: 2024-04' }),
    );
    const adopt = screen.getByRole('button', {
      name: 'Adopt resolution: 2024-04',
    });
    await userEvent.click(adopt);
    expect(screen.getByRole('form')).toHaveAccessibleName(
      'Adopt resolution: 2024-04',
    );
    expect(screen.queryByLabelText(/^number$/i)).toBeNull();
    expect(screen.getByLabelText(/^effective date$/i)).toHaveFocus();
    // A transition is not ?edit=: a refresh shows the table.
    expect(window.location.search).toBe('');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('form')).toBeNull();
    expect(adopt).toHaveFocus();
  });

  it('narrows the table by number or title, and keeps it in ?q=', async () => {
    await renderPanel();
    expect(screen.getByText('2 resolutions')).toBeInTheDocument();
    await userEvent.type(
      screen.getByRole('searchbox', { name: 'Search resolutions' }),
      'park',
    );
    expect(shownNumbers()).toEqual(['2024-04']);
    expect(screen.getByText('1 resolution')).toBeInTheDocument();
    expect(window.location.search).toBe('?q=park');
    await userEvent.clear(
      screen.getByRole('searchbox', { name: 'Search resolutions' }),
    );
    await userEvent.type(
      screen.getByRole('searchbox', { name: 'Search resolutions' }),
      '2024-05',
    );
    expect(shownNumbers()).toEqual(['2024-05']);
  });

  it('narrows the table to one status, and keeps it in ?status=', async () => {
    await renderPanel();
    const status = screen.getByRole('group', { name: 'Status' });
    await userEvent.click(
      within(status).getByRole('button', { name: 'Drafts' }),
    );
    expect(shownNumbers()).toEqual(['2024-04']);
    expect(window.location.search).toBe('?status=draft');
    await userEvent.click(within(status).getByRole('button', { name: 'All' }));
    expect(shownNumbers()).toEqual(['2024-05', '2024-04']);
    expect(window.location.search).toBe('');
  });

  it('opens on the search and status the URL names', async () => {
    window.history.replaceState(
      null,
      '',
      '/admin/resolutions?status=in_force&q=pool',
    );
    await renderPanel();
    expect(shownNumbers()).toEqual(['2024-05']);
    expect(
      screen.getByRole('button', { name: 'In force', pressed: true }),
    ).toBeInTheDocument();
  });

  it('says so when nothing matches', async () => {
    window.history.replaceState(null, '', '/admin/resolutions?q=zzz');
    mocked.fetchResolutions.mockResolvedValue(ROWS);
    render(<ResolutionsManager />);
    expect(await screen.findByText('No resolutions match.')).toBeVisible();
  });

  it('closes the editor when the resolution it holds is deleted', async () => {
    mocked.deleteResolution.mockResolvedValue(undefined);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await renderPanel();
    await userEvent.click(
      screen.getByRole('button', { name: 'Edit resolution: 2024-04' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Delete 2024-04' }),
    );
    expect(await screen.findByText(/resolution deleted/i)).toBeVisible();
    expect(screen.queryByRole('form')).toBeNull();
  });
});

describe('ResolutionsManager ?new and ?edit= (#750)', () => {
  beforeEach(() => {
    mocked.fetchResolutions.mockResolvedValue([
      resolution({ id: 'r1', number: '2024-01', title: 'Pool Hours' }),
    ]);
  });

  it('opens the new resolution form from ?new', async () => {
    window.history.replaceState(null, '', '/admin/resolutions?new');
    render(<ResolutionsManager />);
    expect(await screen.findByRole('form')).toHaveAccessibleName(
      'New resolution',
    );
    expect(window.location.search).toBe('?new');
  });

  it('drops ?new once the new resolution is saved', async () => {
    mocked.saveResolution.mockResolvedValue(undefined);
    window.history.replaceState(null, '', '/admin/resolutions?new');
    render(<ResolutionsManager />);
    await screen.findByRole('form');
    await userEvent.type(screen.getByLabelText(/^number$/i), '2024-02');
    await userEvent.type(screen.getByLabelText(/^title$/i), 'Quiet Hours');
    await userEvent.type(screen.getByLabelText(/^text$/i), 'After 10 p.m.');
    await userEvent.click(
      screen.getByRole('button', { name: 'Add resolution' }),
    );
    await waitFor(() => expect(screen.queryByRole('form')).toBeNull());
    expect(window.location.search).toBe('');
  });

  it('opens the record ?edit= names, not the new form, when the URL has both', async () => {
    window.history.replaceState(null, '', '/admin/resolutions?new&edit=r1');
    render(<ResolutionsManager />);
    expect(await screen.findByDisplayValue('Pool Hours')).toBe(
      screen.getByLabelText(/^title$/i),
    );
    expect(screen.getByRole('form')).toHaveAccessibleName(
      'Edit resolution: 2024-01',
    );
    expect(window.location.search).toBe('?edit=r1');
  });

  it('shows the table and says so for an unknown ?edit=, dropping it', async () => {
    window.history.replaceState(null, '', '/admin/resolutions?edit=gone');
    render(<ResolutionsManager />);
    expect(
      await screen.findByText('That record wasn’t found.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('form')).toBeNull();
    expect(window.location.search).toBe('');
  });
});
