import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import SiteSearch, { type Suggestion } from './SiteSearch';

function result(n: number): Suggestion {
  return {
    kind: 'document',
    title: `Fence guideline ${n}`,
    href: `/documents?doc=d${n}#row-d${n}`,
    chips: ['Policy'],
  };
}

let fetchSpy: ReturnType<typeof vi.spyOn>;

/** Answer every search with these results. */
function answer(results: Suggestion[], status = 200) {
  fetchSpy.mockImplementation(async () =>
    Response.json({ results }, { status }),
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  fetchSpy = vi.spyOn(globalThis, 'fetch');
  answer([]);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const field = () => screen.getByRole('combobox', { name: 'Search the site' });
const options = () => screen.queryAllByRole('option');
const status = () => screen.getByRole('status');

/** Type `q` and let the debounce and the fetch finish. */
async function type(q: string) {
  fireEvent.change(field(), { target: { value: q } });
  await act(() => vi.advanceTimersByTimeAsync(200));
}

function key(name: string) {
  fireEvent.keyDown(field(), { key: name });
}

function renderSearch(props: Partial<Parameters<typeof SiteSearch>[0]> = {}) {
  return render(
    <SiteSearch id="hero-search" popular={[]} signedOut={false} {...props} />,
  );
}

describe('the site search field', () => {
  it('is a GET form to /search, so it works before the island runs', () => {
    renderSearch({ query: 'pool' });
    const form = screen.getByRole('search');
    expect(form).toHaveAttribute('action', '/search');
    expect(form).toHaveAttribute('method', 'get');
    expect(field()).toHaveAttribute('name', 'q');
    expect(field()).toHaveValue('pool');
    expect(field()).toHaveAttribute(
      'placeholder',
      'Try “fence”, “covenants” or “minutes”',
    );
  });

  it('suggests nothing for one character', async () => {
    renderSearch();
    await type('f');
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(field()).toHaveAttribute('aria-expanded', 'false');
  });

  it('waits about 200 ms after the last keystroke, then searches once', async () => {
    answer([result(1)]);
    renderSearch();
    fireEvent.change(field(), { target: { value: 'fe' } });
    await act(() => vi.advanceTimersByTimeAsync(150));
    fireEvent.change(field(), { target: { value: 'fence' } });
    await act(() => vi.advanceTimersByTimeAsync(150));
    expect(fetchSpy).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0][0])).toBe(
      '/api/content/search?q=fence',
    );
  });

  it('shows at most six suggestions, each a link with its kind, and announces the count', async () => {
    answer([1, 2, 3, 4, 5, 6, 7, 8].map(result));
    renderSearch();
    await type('fence');
    expect(field()).toHaveAttribute('aria-expanded', 'true');
    expect(options()).toHaveLength(6);
    expect(options()[0]).toHaveTextContent('Fence guideline 1');
    expect(options()[0]).toHaveTextContent('Policy');
    expect(options()[0]).toHaveAttribute('href', '/documents?doc=d1#row-d1');
    expect(status()).toHaveTextContent('6 results for “fence”');
  });

  it('announces a single result in the singular', async () => {
    answer([result(1)]);
    renderSearch();
    await type('fence');
    expect(status()).toHaveTextContent('1 result for “fence”');
  });

  it('says nothing matches, and announces it', async () => {
    renderSearch({ signedOut: true });
    await type('zebra');
    expect(options()).toHaveLength(0);
    expect(
      screen.getByText(/Nothing matches “zebra”\. Try a broader word, or/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'browse the document library' }),
    ).toHaveAttribute('href', '/documents');
    expect(screen.getByText(/Homeowners can sign in/)).toBeInTheDocument();
    expect(status()).toHaveTextContent('No results for “zebra”');
  });

  it('moves through the suggestions with the arrow keys, wrapping at the ends', async () => {
    answer([1, 2, 3].map(result));
    renderSearch();
    await type('fence');
    const active = () =>
      document.getElementById(
        field().getAttribute('aria-activedescendant') ?? '',
      );
    expect(field()).not.toHaveAttribute('aria-activedescendant');

    key('ArrowDown');
    expect(active()).toHaveTextContent('Fence guideline 1');
    expect(active()).toHaveAttribute('aria-selected', 'true');
    key('ArrowDown');
    key('ArrowDown');
    expect(active()).toHaveTextContent('Fence guideline 3');
    key('ArrowDown');
    expect(active()).toHaveTextContent('Fence guideline 1');
    key('ArrowUp');
    expect(active()).toHaveTextContent('Fence guideline 3');
    expect(
      options().filter((o) => o.getAttribute('aria-selected') === 'true'),
    ).toHaveLength(1);
  });

  it('opens the chosen suggestion on Enter', async () => {
    answer([1, 2].map(result));
    renderSearch();
    await type('fence');
    const opened: string[] = [];
    const record = (event: MouseEvent) => {
      event.preventDefault();
      opened.push((event.target as HTMLAnchorElement).getAttribute('href')!);
    };
    document.addEventListener('click', record);
    try {
      key('ArrowDown');
      key('ArrowDown');
      key('Enter');
    } finally {
      document.removeEventListener('click', record);
    }
    expect(opened).toEqual(['/documents?doc=d2#row-d2']);
  });

  it('leaves Enter to the form while no suggestion is chosen', async () => {
    answer([result(1)]);
    renderSearch();
    await type('fence');
    expect(fireEvent.keyDown(field(), { key: 'Enter' })).toBe(true);
  });

  it('closes the suggestions on Escape and keeps what was typed', async () => {
    answer([result(1)]);
    renderSearch();
    await type('fence');
    key('ArrowDown');
    key('Escape');
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    expect(field()).not.toHaveAttribute('aria-activedescendant');
    expect(options()).toHaveLength(0);
    expect(field()).toHaveValue('fence');
    key('ArrowDown');
    expect(field()).toHaveAttribute('aria-expanded', 'true');
  });

  it('ignores an answer that arrives after a newer search', async () => {
    let releaseOld!: () => void;
    fetchSpy.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          releaseOld = () => resolve(Response.json({ results: [result(9)] }));
        }),
    );
    fetchSpy.mockImplementationOnce(async () =>
      Response.json({ results: [result(1)] }),
    );
    renderSearch();
    await type('fen');
    await type('fence');
    await act(async () => releaseOld());
    expect(options().map((o) => o.textContent)).toEqual([
      expect.stringContaining('Fence guideline 1'),
    ]);
  });

  it('shows nothing when the search is refused', async () => {
    answer([], 429);
    renderSearch();
    await type('fence');
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/Nothing matches/)).not.toBeInTheDocument();
  });
});

describe('the Popular chips', () => {
  it('link to a search for each word', () => {
    renderSearch({ popular: ['Fence', 'Pool hours'] });
    expect(screen.getByRole('link', { name: 'Fence' })).toHaveAttribute(
      'href',
      '/search?q=Fence',
    );
    expect(screen.getByRole('link', { name: 'Pool hours' })).toHaveAttribute(
      'href',
      '/search?q=Pool+hours',
    );
  });

  it('fill the field and suggest, instead of leaving the page', async () => {
    answer([result(1)]);
    renderSearch({ popular: ['Fence'] });
    const chip = screen.getByRole('link', { name: 'Fence' });
    expect(fireEvent.click(chip)).toBe(false);
    expect(field()).toHaveValue('Fence');
    expect(field()).toHaveFocus();
    await act(() => vi.advanceTimersByTimeAsync(200));
    expect(String(fetchSpy.mock.calls[0][0])).toBe(
      '/api/content/search?q=Fence',
    );
    expect(options()).toHaveLength(1);
  });

  it('hide the line when there are none', () => {
    renderSearch({ popular: [] });
    expect(screen.queryByText('Popular:')).not.toBeInTheDocument();
  });
});

describe('the admin jump field (#746)', () => {
  const jumpField = () =>
    screen.getByRole('combobox', { name: 'Jump to a section or record' });

  function renderJump(query?: string) {
    return render(<SiteSearch id="admin-jump" jump query={query} />);
  }

  async function typeJump(q: string) {
    fireEvent.change(jumpField(), { target: { value: q } });
    await act(() => vi.advanceTimersByTimeAsync(200));
  }

  it('is a GET form to /admin/jump, so it works before the island runs', () => {
    renderJump('dues');
    const form = screen.getByRole('search');
    expect(form).toHaveAttribute('action', '/admin/jump');
    expect(form).toHaveAttribute('method', 'get');
    expect(jumpField()).toHaveAttribute('name', 'q');
    expect(jumpField()).toHaveValue('dues');
    expect(jumpField()).toHaveAttribute(
      'placeholder',
      'Jump to a section or record',
    );
  });

  it('asks the board endpoint and shows up to eight suggestions', async () => {
    answer([1, 2, 3, 4, 5, 6, 7, 8, 9].map(result));
    renderJump();
    await typeJump('fence');
    expect(String(fetchSpy.mock.calls[0][0])).toBe('/api/admin/jump?q=fence');
    expect(options()).toHaveLength(8);
    expect(status()).toHaveTextContent('8 results for “fence”');
  });

  it('says only that nothing matches, with no library link', async () => {
    renderJump();
    await typeJump('zebra');
    expect(screen.getByText('Nothing matches “zebra”.')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'browse the document library' }),
    ).not.toBeInTheDocument();
  });
});
