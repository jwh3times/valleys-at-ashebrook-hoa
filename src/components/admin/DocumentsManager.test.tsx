import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';

// The factory's locals are suffixed so they don't shadow the names this
// destructuring binds in the module scope around it.
const { uploadDocument, fetchAdminDocuments, deleteDocument, DuplicateError } =
  vi.hoisted(() => {
    const uploadDocumentMock = vi.fn().mockResolvedValue(undefined);
    const fetchAdminDocumentsMock = vi.fn().mockResolvedValue([]);
    class DuplicateErrorMock extends Error {
      kind: 'exact' | 'near';
      existing?: {
        id: string;
        title: string;
        category: string;
        visibility: string;
      };
      similar?: { id: string; title: string; filename: string }[];

      constructor(kind: 'exact' | 'near', payload: Record<string, unknown>) {
        super(kind);
        this.name = 'DuplicateError';
        this.kind = kind;
        Object.assign(this, payload);
      }
    }
    return {
      uploadDocument: uploadDocumentMock,
      fetchAdminDocuments: fetchAdminDocumentsMock,
      deleteDocument: vi.fn().mockResolvedValue(undefined),
      DuplicateError: DuplicateErrorMock,
    };
  });
vi.mock('../../lib/admin', () => ({
  uploadDocument: (...a: unknown[]) => uploadDocument(...a),
  editDocument: vi.fn(),
  deleteDocument: (...a: unknown[]) => deleteDocument(...a),
  fetchAdminDocuments: (...a: unknown[]) => fetchAdminDocuments(...a),
  DuplicateError,
}));

import DocumentsManager from './DocumentsManager';
import { editDocument } from '../../lib/admin';

function fileInput(): HTMLInputElement {
  return document.querySelector('input[type="file"]') as HTMLInputElement;
}

// jsdom does not recompute a required file input's validity after
// fireEvent.change sets `.files` programmatically, so a real button click
// gets blocked by stale native constraint validation before the submit
// handler ever runs. Dispatching `submit` on the form directly exercises
// the same onSubmit handler without depending on that jsdom quirk.
function submitForm() {
  const form = fileInput().closest('form') as HTMLFormElement;
  fireEvent.submit(form);
}

/** Open the upload form, which stays closed until asked for (#750). */
async function openUpload() {
  fireEvent.click(
    await screen.findByRole('button', { name: 'Upload a document' }),
  );
  await screen.findByRole('form', { name: 'Upload a document' });
}

describe('DocumentsManager upload types', () => {
  beforeEach(() => uploadDocument.mockClear());

  it('accepts the widened extension set on the file input', async () => {
    render(<DocumentsManager />);
    await openUpload();
    const accept = fileInput().getAttribute('accept') ?? '';
    for (const ext of [
      '.pdf',
      '.txt',
      '.md',
      '.csv',
      '.doc',
      '.docx',
      '.xls',
      '.xlsx',
    ]) {
      expect(accept).toContain(ext);
    }
  });

  it('uploads a non-PDF allowed type (.csv)', async () => {
    render(<DocumentsManager />);
    await openUpload();
    fireEvent.change(screen.getByPlaceholderText(/bylaws/i), {
      target: { value: 'Roster' },
    });
    fireEvent.change(fileInput(), {
      target: {
        files: [new File(['a,b'], 'roster.csv', { type: 'text/csv' })],
      },
    });
    submitForm();
    await waitFor(() => expect(uploadDocument).toHaveBeenCalledTimes(1));
    expect(uploadDocument.mock.calls[0][0].name).toBe('roster.csv');
  });

  it('rejects a disallowed extension with a friendly message and no upload', async () => {
    render(<DocumentsManager />);
    await openUpload();
    fireEvent.change(screen.getByPlaceholderText(/bylaws/i), {
      target: { value: 'Bad' },
    });
    fireEvent.change(fileInput(), {
      target: { files: [new File(['x'], 'evil.exe', { type: '' })] },
    });
    submitForm();
    await waitFor(() =>
      expect(screen.getByText(/unsupported file type/i)).toBeInTheDocument(),
    );
    expect(uploadDocument).not.toHaveBeenCalled();
  });
});

describe('DocumentsManager visibility filter', () => {
  const docs = [
    {
      id: '1',
      title: 'Alpha Doc',
      category: 'Governing Documents',
      visibility: 'board',
      updatedAt: '2026-01-01',
      filename: 'alpha.pdf',
    },
    {
      id: '2',
      title: 'Beta Doc',
      category: 'Meeting Minutes',
      visibility: 'board',
      updatedAt: '2026-01-01',
      filename: 'beta.pdf',
    },
    {
      id: '3',
      title: 'Gamma Doc',
      category: 'Forms',
      visibility: 'public',
      updatedAt: '2026-01-01',
      filename: 'gamma.pdf',
    },
  ];

  beforeEach(() => fetchAdminDocuments.mockResolvedValue(docs));

  it('shows every document by default with a per-tier count on each tab', async () => {
    render(<DocumentsManager />);
    expect(await screen.findByText('Alpha Doc')).toBeInTheDocument();
    expect(screen.getByText('Beta Doc')).toBeInTheDocument();
    expect(screen.getByText('Gamma Doc')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /All \(3\)/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Everyone \(1\)/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Homeowners \(0\)/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Board \(2\)/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'View document: Alpha Doc' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Edit document: Alpha Doc' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Delete document: Alpha Doc' }),
    ).toBeInTheDocument();
  });

  it('shows only the selected tier when a tab is clicked', async () => {
    render(<DocumentsManager />);
    await screen.findByText('Alpha Doc');
    fireEvent.click(screen.getByRole('button', { name: /Board \(2\)/ }));
    expect(screen.getByText('Alpha Doc')).toBeInTheDocument();
    expect(screen.getByText('Beta Doc')).toBeInTheDocument();
    expect(screen.queryByText('Gamma Doc')).not.toBeInTheDocument();
  });

  it('shows an empty message when no documents match the selected tab', async () => {
    render(<DocumentsManager />);
    await screen.findByText('Alpha Doc');
    fireEvent.click(screen.getByRole('button', { name: /Homeowners \(0\)/ }));
    expect(screen.queryByText('Alpha Doc')).not.toBeInTheDocument();
    expect(
      screen.getByText(/no documents are set to this visibility/i),
    ).toBeInTheDocument();
  });
});

describe('DocumentsManager duplicate handling', () => {
  beforeEach(() => uploadDocument.mockReset());

  function fillAndSubmit() {
    fireEvent.change(screen.getByPlaceholderText(/bylaws/i), {
      target: { value: 'Minutes' },
    });
    fireEvent.change(fileInput(), {
      target: {
        files: [new File(['x'], 'minutes.pdf', { type: 'application/pdf' })],
      },
    });
    submitForm();
  }

  it('shows a blocking message on an exact duplicate and offers no override', async () => {
    uploadDocument.mockRejectedValueOnce(
      new DuplicateError('exact', {
        existing: {
          id: '1',
          title: 'Existing Minutes',
          category: 'Other',
          visibility: 'board',
        },
      }),
    );
    render(<DocumentsManager />);
    await openUpload();
    fillAndSubmit();
    await waitFor(() =>
      expect(screen.getByText(/already on the site/i)).toBeInTheDocument(),
    );
    expect(
      screen.queryByRole('button', { name: /upload anyway/i }),
    ).not.toBeInTheDocument();
  });

  it('shows an "Upload anyway" action on a near duplicate and re-submits confirmed', async () => {
    uploadDocument
      .mockRejectedValueOnce(
        new DuplicateError('near', {
          similar: [{ id: '2', title: 'Close Minutes', filename: 'close.pdf' }],
        }),
      )
      .mockResolvedValueOnce(undefined);
    render(<DocumentsManager />);
    await openUpload();
    fillAndSubmit();
    const anyway = await screen.findByRole('button', {
      name: /upload anyway/i,
    });
    fireEvent.click(anyway);
    await waitFor(() => expect(uploadDocument).toHaveBeenCalledTimes(2));
    expect(uploadDocument.mock.calls[1][4]).toBe(true);
  });
});

describe('DocumentsManager searchability badge', () => {
  beforeEach(() =>
    fetchAdminDocuments.mockResolvedValue([
      {
        id: '1',
        title: 'Scanned Deed',
        category: 'Maps & Deeds',
        visibility: 'board',
        updatedAt: '2026-01-01',
        filename: 'scanned-deed.pdf',
        ragStatus: 'unsupported',
      },
      {
        id: '2',
        title: 'Clean Bylaws',
        category: 'Governing Documents',
        visibility: 'board',
        updatedAt: '2026-01-01',
        filename: 'clean-bylaws.pdf',
        ragStatus: 'ok',
      },
    ]),
  );

  it('shows a "Not searchable" badge only for unsupported documents', async () => {
    render(<DocumentsManager />);
    await screen.findByText('Scanned Deed');
    expect(screen.getByText('Clean Bylaws')).toBeInTheDocument();
    // Exactly one badge — the scanned doc, not the clean one.
    expect(screen.getAllByText(/not searchable/i)).toHaveLength(1);
  });
});

describe('DocumentsManager search', () => {
  const docs = [
    {
      id: '1',
      title: 'Annual Budget',
      category: 'Financials',
      visibility: 'board',
      updatedAt: '2026-01-01',
      filename: 'budget-2026.pdf',
    },
    {
      id: '2',
      title: 'Meeting Minutes',
      category: 'Meeting Minutes',
      visibility: 'public',
      updatedAt: '2026-01-01',
      filename: 'minutes-jan.pdf',
    },
    {
      id: '3',
      title: 'Community Bylaws',
      category: 'Governing Documents',
      visibility: 'board',
      updatedAt: '2026-01-01',
      filename: 'bylaws.pdf',
    },
  ];

  beforeEach(() => fetchAdminDocuments.mockResolvedValue(docs));

  function searchBox() {
    return screen.getByPlaceholderText(/search by title or filename/i);
  }

  it('narrows the list to documents whose title matches the query', async () => {
    render(<DocumentsManager />);
    await screen.findByText('Annual Budget');
    fireEvent.change(searchBox(), { target: { value: 'bylaws' } });
    expect(screen.getByText('Community Bylaws')).toBeInTheDocument();
    expect(screen.queryByText('Annual Budget')).not.toBeInTheDocument();
    expect(screen.queryByText('Meeting Minutes')).not.toBeInTheDocument();
  });

  it('matches on filename when the title does not contain the query', async () => {
    render(<DocumentsManager />);
    await screen.findByText('Annual Budget');
    // 'minutes-jan' is only in the filename of doc 2; also substring of its title,
    // so use the date fragment that is filename-only.
    fireEvent.change(searchBox(), { target: { value: 'jan' } });
    expect(
      screen.getByRole('rowheader', { name: /^Meeting Minutes/ }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Annual Budget')).not.toBeInTheDocument();
    expect(screen.queryByText('Community Bylaws')).not.toBeInTheDocument();
  });

  it('composes with the visibility tab as AND', async () => {
    render(<DocumentsManager />);
    await screen.findByText('Annual Budget');
    // Board tab: docs 1 and 3. Query 'community' further narrows to doc 3.
    fireEvent.click(screen.getByRole('button', { name: /Board \(2\)/ }));
    fireEvent.change(searchBox(), { target: { value: 'community' } });
    expect(screen.getByText('Community Bylaws')).toBeInTheDocument();
    expect(screen.queryByText('Annual Budget')).not.toBeInTheDocument();
  });

  it('shows a search-specific empty message when nothing matches', async () => {
    render(<DocumentsManager />);
    await screen.findByText('Annual Budget');
    fireEvent.change(searchBox(), { target: { value: 'zzzznomatch' } });
    expect(
      screen.getByText(/no documents match your search/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/no documents are set to this visibility/i),
    ).not.toBeInTheDocument();
  });
});

describe('DocumentsManager uploader and refused deletes', () => {
  const row = (overrides: Record<string, unknown>) => ({
    id: 'd1',
    title: 'Pool Rules',
    category: 'Rules & Regulations',
    visibility: 'board',
    updatedAt: '2026-01-01',
    filename: 'pool-rules.pdf',
    ragStatus: 'ok',
    uploadedBy: null,
    uploadedByName: null,
    ...overrides,
  });

  it('shows who uploaded a document', async () => {
    fetchAdminDocuments.mockResolvedValueOnce([
      row({ uploadedBy: 'u1', uploadedByName: 'Uploader One' }),
    ]);
    render(<DocumentsManager />);
    expect(
      await screen.findByText(/Uploaded by Uploader One/),
    ).toBeInTheDocument();
  });

  it('says "a former account" when the uploader no longer exists', async () => {
    fetchAdminDocuments.mockResolvedValueOnce([
      row({ uploadedBy: 'gone', uploadedByName: null }),
    ]);
    render(<DocumentsManager />);
    expect(
      await screen.findByText(/Uploaded by a former account/),
    ).toBeInTheDocument();
  });

  it('shows no uploader line when none was recorded', async () => {
    fetchAdminDocuments.mockResolvedValueOnce([row({})]);
    render(<DocumentsManager />);
    await screen.findByText('Pool Rules');
    expect(screen.queryByText(/Uploaded by/)).toBeNull();
  });

  it('shows why a delete was refused and keeps the document listed', async () => {
    fetchAdminDocuments.mockResolvedValue([row({})]);
    deleteDocument.mockRejectedValueOnce(
      new Error(
        "This document can't be deleted: a recorded roster change cites it as evidence.",
      ),
    );
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<DocumentsManager />);
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Delete document: Pool Rules',
      }),
    );
    expect(
      await screen.findByText(/a recorded roster change cites it as evidence/),
    ).toBeInTheDocument();
    expect(screen.getByText('Pool Rules')).toBeInTheDocument();
  });
});

// #294 slice 1: the board marks homeowner documents Tenant-Visible.
describe('DocumentsManager Tenant-Visible mark', () => {
  const row = (overrides: Record<string, unknown>) => ({
    id: 'h1',
    title: 'Architectural Rules',
    category: 'Rules & Regulations',
    visibility: 'homeowner',
    updatedAt: '2026-01-01',
    filename: 'arch.pdf',
    ragStatus: 'ok',
    tenantVisible: false,
    uploadedBy: null,
    uploadedByName: null,
    ...overrides,
  });
  const edited = vi.mocked(editDocument);

  beforeEach(() => edited.mockReset().mockResolvedValue(undefined));

  async function openEdit(title: string) {
    render(<DocumentsManager />);
    fireEvent.click(
      await screen.findByRole('button', { name: `Edit document: ${title}` }),
    );
  }

  function setVisibility(value: string) {
    fireEvent.change(screen.getByRole('combobox', { name: 'Visible to' }), {
      target: { value },
    });
  }

  it('offers the mark only while the document is homeowner-tier', async () => {
    fetchAdminDocuments.mockResolvedValue([row({})]);
    await openEdit('Architectural Rules');
    expect(screen.getByLabelText(/Tenant-Visible/)).toBeInTheDocument();
    setVisibility('public');
    expect(screen.queryByLabelText(/Tenant-Visible/)).toBeNull();
  });

  it('saves the mark with the edit', async () => {
    fetchAdminDocuments.mockResolvedValue([row({})]);
    await openEdit('Architectural Rules');
    fireEvent.click(screen.getByLabelText(/Tenant-Visible/));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(edited).toHaveBeenCalledWith(
        'h1',
        expect.objectContaining({ tenantVisible: true }),
      ),
    );
  });

  it('clears the mark when the document leaves the homeowner tier', async () => {
    fetchAdminDocuments.mockResolvedValue([row({ tenantVisible: true })]);
    await openEdit('Architectural Rules');
    setVisibility('board');
    setVisibility('homeowner');
    expect(screen.getByLabelText(/Tenant-Visible/)).not.toBeChecked();
    setVisibility('board');
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(edited).toHaveBeenCalledWith(
        'h1',
        expect.objectContaining({ visibility: 'board', tenantVisible: false }),
      ),
    );
  });

  it('badges marked documents and filters to them', async () => {
    fetchAdminDocuments.mockResolvedValue([
      row({ tenantVisible: true }),
      row({ id: 'h2', title: 'Board Minutes', tenantVisible: false }),
    ]);
    render(<DocumentsManager />);
    await screen.findByText('Board Minutes');
    expect(
      screen.getAllByText('Tenant-Visible', { selector: 'span' }),
    ).toHaveLength(1);
    fireEvent.click(
      screen.getByRole('button', { name: /Tenant-Visible \(1\)/ }),
    );
    expect(screen.getByText('Architectural Rules')).toBeInTheDocument();
    expect(screen.queryByText('Board Minutes')).toBeNull();
  });
});

// #732 (spec #715, #702): Description and Document Date on upload and edit,
// blank by default, and the list sortable by Document Date so the board can
// fill in and spot the blanks.
describe('DocumentsManager Document Date and Description', () => {
  const row = (overrides: Record<string, unknown>) => ({
    id: 'd1',
    title: 'Pool Rules',
    category: 'Policies',
    visibility: 'public',
    updatedAt: '2026-07-11T00:00:00.000Z',
    filename: 'pool.pdf',
    ragStatus: 'ok',
    tenantVisible: false,
    uploadedBy: null,
    uploadedByName: null,
    description: null,
    documentDate: null,
    ...overrides,
  });
  const edited = vi.mocked(editDocument);

  beforeEach(() => {
    uploadDocument.mockClear();
    edited.mockReset().mockResolvedValue(undefined);
    fetchAdminDocuments.mockResolvedValue([]);
  });

  function chooseFile() {
    fireEvent.change(screen.getByPlaceholderText(/bylaws/i), {
      target: { value: 'Pool Rules' },
    });
    fireEvent.change(fileInput(), {
      target: { files: [new File(['x'], 'pool.pdf', { type: '' })] },
    });
  }

  it('starts both upload fields blank', async () => {
    render(<DocumentsManager />);
    await openUpload();
    expect(screen.getByLabelText(/^Description/)).toHaveValue('');
    expect(screen.getByLabelText(/^Document Date/)).toHaveValue('');
  });

  it('uploads with a description and a Document Date', async () => {
    render(<DocumentsManager />);
    await openUpload();
    chooseFile();
    fireEvent.change(screen.getByLabelText(/^Description/), {
      target: { value: 'Hours and guest rules.' },
    });
    fireEvent.change(screen.getByLabelText(/^Document Date/), {
      target: { value: '2023-03' },
    });
    submitForm();
    await waitFor(() => expect(uploadDocument).toHaveBeenCalledTimes(1));
    expect(uploadDocument.mock.calls[0][5]).toEqual({
      description: 'Hours and guest rules.',
      documentDate: '2023-03',
    });
  });

  it('refuses a malformed Document Date before uploading', async () => {
    render(<DocumentsManager />);
    await openUpload();
    chooseFile();
    fireEvent.change(screen.getByLabelText(/^Document Date/), {
      target: { value: '2023-00' },
    });
    submitForm();
    expect(
      await screen.findByText(/Enter the Document Date as a year/),
    ).toBeInTheDocument();
    expect(uploadDocument).not.toHaveBeenCalled();
  });

  it('caps the description at 300 characters', async () => {
    render(<DocumentsManager />);
    await openUpload();
    expect(screen.getByLabelText(/^Description/)).toHaveAttribute(
      'maxLength',
      '300',
    );
  });

  it('edits both fields, prefilled from the document', async () => {
    fetchAdminDocuments.mockResolvedValue([
      row({ documentDate: '2019', description: 'Old text' }),
    ]);
    render(<DocumentsManager />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Edit document: Pool Rules' }),
    );
    expect(screen.getByLabelText(/^Document Date/)).toHaveValue('2019');
    expect(screen.getByLabelText(/^Description/)).toHaveValue('Old text');
    fireEvent.change(screen.getByLabelText(/^Document Date/), {
      target: { value: '2019-06-01' },
    });
    fireEvent.change(screen.getByLabelText(/^Description/), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(edited).toHaveBeenCalledWith(
        'd1',
        expect.objectContaining({
          documentDate: '2019-06-01',
          description: '',
        }),
      ),
    );
  });

  it('refuses a malformed Document Date before saving an edit', async () => {
    fetchAdminDocuments.mockResolvedValue([row({})]);
    render(<DocumentsManager />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Edit document: Pool Rules' }),
    );
    fireEvent.change(screen.getByLabelText(/^Document Date/), {
      target: { value: '2023-02-30' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(
      await screen.findByText(/Enter the Document Date as a year/),
    ).toBeInTheDocument();
    expect(edited).not.toHaveBeenCalled();
  });

  it('shows each Document Date as written, and marks the undated', async () => {
    fetchAdminDocuments.mockResolvedValue([
      row({ id: 'a', title: 'Year doc', documentDate: '2023' }),
      row({ id: 'b', title: 'Month doc', documentDate: '2023-03' }),
      row({ id: 'c', title: 'Day doc', documentDate: '2023-03-14' }),
      row({ id: 'e', title: 'Undated doc', documentDate: null }),
    ]);
    render(<DocumentsManager />);
    await screen.findByText('Year doc');
    // The Document Date column (#750): the date as written, or a dash.
    const dated = (title: string) =>
      within(
        screen
          .getByRole('rowheader', { name: (name) => name.startsWith(title) })
          .closest('tr')!,
      )
        .getByText('Document Date')
        .closest('td')?.textContent;
    expect(dated('Year doc')).toBe('Document Date 2023');
    expect(dated('Month doc')).toBe('Document Date March 2023');
    expect(dated('Day doc')).toBe('Document Date 14 March 2023');
    expect(dated('Undated doc')).toBe('Document Date —');
  });

  it('sorts by Document Date either way, undated last then first', async () => {
    // Undated sits between dated rows as loaded, so the sort compares it on
    // both sides, not only as the second argument.
    fetchAdminDocuments.mockResolvedValue([
      row({ id: 'o', title: 'Older', documentDate: '2019-11' }),
      row({ id: 'u', title: 'Undated', documentDate: null }),
      row({ id: 'y', title: 'Year 2023', documentDate: '2023' }),
      row({ id: 'd', title: 'Day 2023', documentDate: '2023-05-01' }),
    ]);
    render(<DocumentsManager />);
    await screen.findByText('Undated');
    const order = () =>
      screen
        .getAllByRole('rowheader')
        .map((cell) => cell.firstChild?.textContent);
    // The sortable column (#750): its heading steps from the list as loaded
    // to newest first, oldest first, and back.
    const heading = screen.getByRole('columnheader', { name: /Document Date/ });
    const sort = within(heading).getByRole('button', { name: 'Document Date' });
    // The default stays the list as loaded: most recently updated first.
    expect(order()).toEqual(['Older', 'Undated', 'Year 2023', 'Day 2023']);
    expect(heading).toHaveAttribute('aria-sort', 'none');
    fireEvent.click(sort);
    expect(order()).toEqual(['Day 2023', 'Year 2023', 'Older', 'Undated']);
    expect(heading).toHaveAttribute('aria-sort', 'descending');
    expect(sort).toHaveAccessibleDescription(
      'Newest Document Date first, undated last.',
    );
    fireEvent.click(sort);
    expect(order()).toEqual(['Undated', 'Older', 'Year 2023', 'Day 2023']);
    expect(heading).toHaveAttribute('aria-sort', 'ascending');
    fireEvent.click(sort);
    expect(order()).toEqual(['Older', 'Undated', 'Year 2023', 'Day 2023']);
    expect(heading).toHaveAttribute('aria-sort', 'none');
  });
});

// The Announcements layout (#750, after #748): the editor opens beside the
// table from Upload a document (`?new`) or a row's Edit (`?edit=`), and the
// toolbar's search and Visible to filter live in the URL.
describe('DocumentsManager layout and URL state (#750)', () => {
  const doc = (id: string, title: string, visibility: string) => ({
    id,
    title,
    category: 'Policies',
    visibility,
    updatedAt: '2026-01-01',
    filename: `${id}.pdf`,
    ragStatus: 'ok',
    tenantVisible: false,
    uploadedBy: null,
    uploadedByName: null,
    description: null,
    documentDate: null,
  });

  beforeEach(() => {
    vi.mocked(editDocument).mockReset().mockResolvedValue(undefined);
    fetchAdminDocuments.mockResolvedValue([
      doc('d1', 'Pool Rules', 'public'),
      doc('d2', 'Budget', 'board'),
    ]);
  });

  async function renderPanel() {
    render(<DocumentsManager />);
    await screen.findByRole('rowheader', { name: /^Pool Rules/ });
  }

  function shownTitles() {
    return screen
      .queryAllByRole('rowheader')
      .map((cell) => cell.firstChild?.textContent);
  }

  it('keeps the editor closed until Upload a document opens it, focus in Title', async () => {
    await renderPanel();
    expect(screen.queryByRole('form')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Upload a document' }));
    expect(screen.getByRole('form')).toHaveAccessibleName('Upload a document');
    expect(screen.getByPlaceholderText(/bylaws/i)).toHaveFocus();
    expect(window.location.search).toBe('?new');
  });

  it('starts each upload blank, but keeps what was typed when pressed again', async () => {
    await renderPanel();
    const open = screen.getByRole('button', { name: 'Upload a document' });
    fireEvent.click(open);
    fireEvent.change(screen.getByPlaceholderText(/bylaws/i), {
      target: { value: 'Pool Rules 2026' },
    });
    fireEvent.click(open);
    expect(screen.getByPlaceholderText(/bylaws/i)).toHaveValue(
      'Pool Rules 2026',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(open);
    expect(screen.getByPlaceholderText(/bylaws/i)).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'Visible to' })).toHaveValue(
      'board',
    );
  });

  it('opens a row’s Edit beside the table, marks the row, and hands focus back on close', async () => {
    await renderPanel();
    const edit = screen.getByRole('button', { name: 'Edit document: Budget' });
    fireEvent.click(edit);
    expect(screen.getByRole('form')).toHaveAccessibleName(
      'Edit document: Budget',
    );
    expect(screen.getByLabelText('Title')).toHaveFocus();
    expect(edit.closest('tr')).toHaveAttribute('aria-current', 'true');
    expect(window.location.search).toBe('?edit=d2');
    fireEvent.click(screen.getByRole('button', { name: 'Close the editor' }));
    expect(screen.queryByRole('form')).toBeNull();
    expect(edit).toHaveFocus();
    expect(window.location.search).toBe('');
  });

  it('closes the editor once an edit is saved', async () => {
    await renderPanel();
    fireEvent.click(
      screen.getByRole('button', { name: 'Edit document: Budget' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Document updated.')).toBeVisible();
    expect(screen.queryByRole('form')).toBeNull();
  });

  it('closes the editor when the document it holds is deleted', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await renderPanel();
    fireEvent.click(
      screen.getByRole('button', { name: 'Edit document: Budget' }),
    );
    expect(screen.getByRole('form')).toHaveAccessibleName(
      'Edit document: Budget',
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Delete document: Budget' }),
    );
    expect(await screen.findByText('Document deleted.')).toBeVisible();
    expect(screen.queryByRole('form')).toBeNull();
  });

  it('keeps the editor on another document when a different one is deleted', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await renderPanel();
    fireEvent.click(
      screen.getByRole('button', { name: 'Edit document: Budget' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Delete document: Pool Rules' }),
    );
    expect(await screen.findByText('Document deleted.')).toBeVisible();
    expect(screen.getByRole('form')).toHaveAccessibleName(
      'Edit document: Budget',
    );
  });

  it('keeps the search in ?q= and the audience in ?visible=', async () => {
    await renderPanel();
    expect(screen.getByText('2 documents')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Board \(1\)/ }));
    expect(shownTitles()).toEqual(['Budget']);
    expect(window.location.search).toBe('?visible=board');
    fireEvent.click(screen.getByRole('button', { name: /All \(2\)/ }));
    expect(window.location.search).toBe('');
    fireEvent.change(
      screen.getByRole('searchbox', { name: 'Search documents' }),
      {
        target: { value: 'pool' },
      },
    );
    expect(shownTitles()).toEqual(['Pool Rules']);
    expect(screen.getByText('1 document')).toBeInTheDocument();
    expect(window.location.search).toBe('?q=pool');
  });

  it('opens on the search and audience the URL names', async () => {
    window.history.replaceState(null, '', '/admin/documents?visible=public');
    await renderPanel();
    expect(shownTitles()).toEqual(['Pool Rules']);
    expect(
      screen.getByRole('button', { name: /Everyone \(1\)/, pressed: true }),
    ).toBeInTheDocument();
  });

  it('opens the upload form from ?new', async () => {
    window.history.replaceState(null, '', '/admin/documents?new');
    await renderPanel();
    expect(screen.getByRole('form')).toHaveAccessibleName('Upload a document');
    expect(window.location.search).toBe('?new');
  });

  it('opens the document ?edit= names, not the upload form, when the URL has both', async () => {
    window.history.replaceState(null, '', '/admin/documents?new&edit=d1');
    render(<DocumentsManager />);
    expect(await screen.findByDisplayValue('Pool Rules')).toBe(
      screen.getByLabelText('Title'),
    );
    expect(screen.getByRole('form')).toHaveAccessibleName(
      'Edit document: Pool Rules',
    );
    expect(window.location.search).toBe('?edit=d1');
  });

  it('shows the table and says so for an unknown ?edit=, dropping it', async () => {
    window.history.replaceState(null, '', '/admin/documents?edit=gone');
    render(<DocumentsManager />);
    expect(
      await screen.findByText('That record wasn’t found.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('form')).toBeNull();
    expect(window.location.search).toBe('');
  });

  it('closes the upload form and drops ?new once the upload succeeds', async () => {
    uploadDocument.mockReset().mockResolvedValue(undefined);
    window.history.replaceState(null, '', '/admin/documents?new');
    await renderPanel();
    fireEvent.change(screen.getByPlaceholderText(/bylaws/i), {
      target: { value: 'Roster' },
    });
    fireEvent.change(fileInput(), {
      target: { files: [new File(['a'], 'roster.pdf', { type: '' })] },
    });
    submitForm();
    expect(await screen.findByText('Document uploaded.')).toBeVisible();
    expect(screen.queryByRole('form')).toBeNull();
    expect(window.location.search).toBe('');
  });
});
