import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createQueryClient } from '@/lib/queryClient';
import type { AdminTalentBlockList, AdminTalentBlockRow } from '@/shared/dto/admin-talent-block';

import { TalentBlocksPage } from './TalentBlocksPage';

// The page keeps its filters in the URL. Like Next's router, `replace`
// changes the location and re-renders whoever reads the search params, so a
// test sees what the next click really starts from.
const { replace, subscribe } = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  return {
    replace: vi.fn((url: string) => {
      window.history.replaceState(null, '', url);
      listeners.forEach((listener) => listener());
    }),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
});
vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    useRouter: () => ({ replace, push: vi.fn() }),
    useSearchParams: () =>
      new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search)),
  };
});

const API = 'http://localhost:3000/v1/admin/talent-blocks';

const AT = '2026-12-16T10:00:00.000Z';
const MONA = { id: 'tp-mona', userId: 'u-mona', displayName: 'Mona Adel' };
const SARA = { id: 'tp-sara', userId: 'u-sara', displayName: 'Sara Mansour' };
const NILE = { id: 'pp-nile', userId: 'u-nile', companyName: 'Nile Films' };
const DELTA = { id: 'pp-delta', userId: 'u-delta', companyName: 'Delta Ads' };

const block = (overrides: Partial<AdminTalentBlockRow>): AdminTalentBlockRow => ({
  talent: MONA,
  producer: NILE,
  reason: null,
  note: null,
  // A block from before the cascade counts and report link were kept.
  cascade: null,
  reportId: null,
  createdAt: AT,
  updatedAt: AT,
  ...overrides,
});

const ROWS: AdminTalentBlockRow[] = [
  block({ reason: 'HARASSMENT' }),
  block({ talent: SARA, producer: DELTA, reason: 'OTHER', note: 'Kept calling me at night' }),
  // A set-2 build, or a block made before set 3: no reason.
  block({ talent: SARA, producer: NILE }),
  // A reason this build does not know (the list is the owner's call).
  block({ producer: DELTA, reason: 'RUDE_ON_SET' }),
];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const fetchMock = vi.fn<typeof fetch>();
let answer: () => Response | Promise<Response>;

const reads = () => fetchMock.mock.calls.map(([url]) => new URL(String(url)).searchParams);

function renderPage() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <TalentBlocksPage />
    </QueryClientProvider>,
  );
}

const list = (items: AdminTalentBlockRow[], total = items.length): AdminTalentBlockList => ({
  items,
  total,
  page: 1,
  pageSize: 20,
});

// Full antd tables under jsdom are slow.
vi.setConfig({ testTimeout: 20_000 });

describe('<TalentBlocksPage>', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/talent-blocks');
    replace.mockClear();
    answer = () => json(list(ROWS));
    fetchMock
      .mockReset()
      .mockImplementation(async (input) =>
        String(input).startsWith(`${API}?`) ? answer() : json({ title: 'Not found' }, 404),
      );
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('lists each block with its reason, note and links to both people', async () => {
    renderPage();

    const harassment = (await screen.findByText('Harassment or abuse')).closest('tr')!;
    expect(within(harassment).getByRole('link', { name: 'Mona Adel' })).toHaveAttribute(
      'href',
      '/users/u-mona',
    );
    expect(within(harassment).getByRole('link', { name: 'Nile Films' })).toHaveAttribute(
      'href',
      '/users/u-nile',
    );

    const other = screen.getByText('Something else').closest('tr')!;
    expect(within(other).getByText('Kept calling me at night')).toBeInTheDocument();
    expect(screen.getByText('No reason given')).toBeInTheDocument();
    expect(screen.getByText('RUDE_ON_SET')).toBeInTheDocument();
    expect(screen.getByText('4 blocks')).toBeInTheDocument();
  });

  it('asks for the first page with no filters', async () => {
    renderPage();
    await screen.findByText('Harassment or abuse');

    expect(reads()[0].toString()).toBe('page=1&pageSize=20');
  });

  it('reads the filters and page from the URL', async () => {
    window.history.replaceState(null, '', '/talent-blocks?reason=SCAM&producerId=pp-nile&page=2');
    renderPage();
    await screen.findByText('Harassment or abuse');

    const sent = reads()[0];
    expect(sent.get('reason')).toBe('SCAM');
    expect(sent.get('producerId')).toBe('pp-nile');
    expect(sent.get('page')).toBe('2');
  });

  it('ignores a reason in the URL that is not on the list', async () => {
    window.history.replaceState(null, '', '/talent-blocks?reason=RUDE_ON_SET');
    renderPage();
    await screen.findByText('Harassment or abuse');

    expect(reads()[0].has('reason')).toBe(false);
  });

  it('filters by reason from the shared list, back on page 1', async () => {
    window.history.replaceState(null, '', '/talent-blocks?page=3');
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Harassment or abuse');

    await user.click(screen.getByRole('combobox', { name: 'Reason' }));
    await user.click(await screen.findByTitle('Scam or a suspicious request'));

    expect(replace).toHaveBeenCalledWith('/talent-blocks?reason=SCAM');
  });

  it("narrows to one producer's blocks from a row, then to one talent's among them", async () => {
    const user = userEvent.setup();
    renderPage();
    const harassment = async () => (await screen.findByText('Harassment or abuse')).closest('tr')!;

    await user.click(
      within(await harassment()).getByRole('button', { name: 'Only blocks of Nile Films' }),
    );
    expect(window.location.search).toBe('?producerId=pp-nile');
    await waitFor(() => expect(reads().at(-1)?.get('producerId')).toBe('pp-nile'));

    // The second filter adds to the first: both people, back on page 1.
    await user.click(
      within(await harassment()).getByRole('button', { name: 'Only blocks by Mona Adel' }),
    );
    expect(window.location.search).toBe('?producerId=pp-nile&talentId=tp-mona');
    await waitFor(() => expect(reads().at(-1)?.get('talentId')).toBe('tp-mona'));
    expect(reads().at(-1)?.get('producerId')).toBe('pp-nile');
  });

  it('names an active producer filter and clears it', async () => {
    window.history.replaceState(null, '', '/talent-blocks?producerId=pp-nile&reason=HARASSMENT');
    answer = () => json(list([ROWS[0]]));
    const user = userEvent.setup();
    renderPage();

    // Named by the id until the rows say who it is.
    const chip = await screen.findByTestId('filter-producer');
    await waitFor(() => expect(chip).toHaveTextContent('Producer: Nile Films'));
    await user.click(within(chip).getByRole('button', { name: 'Clear the producer filter' }));

    expect(replace).toHaveBeenCalledWith('/talent-blocks?reason=HARASSMENT');
  });

  it('pages through the server total', async () => {
    answer = () => json(list(ROWS, 45));
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('45 blocks')).toBeInTheDocument();
    await user.click(screen.getByTitle('2'));

    expect(replace).toHaveBeenCalledWith('/talent-blocks?page=2');
    await waitFor(() => expect(reads().at(-1)?.get('page')).toBe('2'));
  });

  it('moves the pager to the asked page while that page loads', async () => {
    answer = () => json(list(ROWS, 45));
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByText('45 blocks')).toBeInTheDocument();

    // Page 2 never answers: the table still shows page 1's rows meanwhile.
    answer = () => new Promise<Response>(() => {});
    await user.click(screen.getByTitle('2'));

    await waitFor(() => expect(reads().at(-1)?.get('page')).toBe('2'));
    expect(screen.getByText('Harassment or abuse')).toBeInTheDocument();
    expect(screen.getByTitle('2')).toHaveClass('ant-pagination-item-active');
    expect(screen.getByTitle('1')).not.toHaveClass('ant-pagination-item-active');
  });

  it('says so when nothing matches', async () => {
    answer = () => json(list([]));
    renderPage();

    expect(await screen.findByText('No blocks match these filters.')).toBeInTheDocument();
  });

  it('shows an error instead of an empty list when the read fails', async () => {
    answer = () => json({ code: 'INTERNAL_ERROR', status: 500, title: 'Boom' }, 500);
    renderPage();

    expect(await screen.findByText('Could not load talent blocks')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('table')).not.toBeInTheDocument());
  });
});
