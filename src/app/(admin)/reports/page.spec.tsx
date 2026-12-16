import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createQueryClient } from '@/lib/queryClient';
import { reportPath } from '@/lib/routes';
import type { AdminReportView } from '@/shared';
import { replace } from '@/test/urlRouter';

import ReportsPage from './page';

// Filters live in the URL; the stand-in router moves it like Next's does.
vi.mock('next/navigation', async () => (await import('@/test/urlRouter')).navigation);
vi.mock('react-hot-toast', () => ({
  default: { promise: (p: Promise<unknown>) => p, success: vi.fn(), error: vi.fn() },
}));
vi.mock('@/lib/sound', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/sound')>()),
  playCue: vi.fn(),
}));

const API = 'http://localhost:3000/v1/admin/reports';

const report = (overrides: Partial<AdminReportView>): AdminReportView => ({
  id: 'r1',
  subjectType: 'PRODUCER_PROFILE',
  subjectId: 'pp-nile',
  reason: 'OTHER',
  notes: null,
  flagged: false,
  status: 'OPEN',
  priority: 'NORMAL',
  createdAt: '2026-12-16T10:00:00.000Z',
  resolvedAt: null,
  resolutionNote: null,
  reporter: { userId: 'u-mona', role: 'TALENT', displayName: 'Mona Adel', phone: null },
  subject: {
    exists: true,
    title: 'Nile Films',
    excerpt: null,
    ownerUserId: 'u-nile',
    projectId: null,
    hiddenAt: null,
  },
  source: 'DIRECT',
  blockReason: null,
  ...overrides,
});

const QUEUE: AdminReportView[] = [
  report({
    id: 'r-block',
    reason: 'HARASSMENT',
    priority: 'HIGH',
    source: 'BLOCK',
    blockReason: 'HARASSMENT',
  }),
  report({
    id: 'r-direct',
    reason: 'FAKE_PROFILE',
    subject: { ...report({}).subject, title: 'Delta Ads' },
    subjectId: 'pp-delta',
  }),
  // A block reason this build does not know: shown as stored.
  report({
    id: 'r-unknown',
    source: 'BLOCK',
    blockReason: 'RUDE_ON_SET',
    subject: { ...report({}).subject, title: 'Cairo Casting' },
  }),
  // A block that gave no reason still files a report.
  report({
    id: 'r-bare',
    source: 'BLOCK',
    subject: { ...report({}).subject, title: 'Giza Studios' },
  }),
  // The talent reported first, then blocked: the block matched the open
  // report, raised it and filled in its block reason; it stays DIRECT.
  report({
    id: 'r-matched',
    reason: 'FAKE_PROFILE',
    priority: 'HIGH',
    blockReason: 'HARASSMENT',
    subjectId: 'pp-sphinx',
    subject: { ...report({}).subject, title: 'Sphinx Media' },
  }),
];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const fetchMock = vi.fn<typeof fetch>();

function renderPage() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <ReportsPage />
    </QueryClientProvider>,
  );
}

const rowOf = async (subject: string) => (await screen.findByText(subject)).closest('tr')!;

vi.setConfig({ testTimeout: 20_000 });

/** The query of each queue read, in order. */
const reads = () =>
  fetchMock.mock.calls
    .map(([url]) => new URL(String(url)))
    .filter((url) => url.pathname.endsWith('/admin/reports'))
    .map((url) => url.searchParams);

/** A queue answer with a cursor to a next page. */
const page = (items: AdminReportView[], nextCursor: string | null = null) =>
  json({ items, nextCursor });

describe('/reports', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/reports');
    replace.mockClear();
    fetchMock
      .mockReset()
      .mockImplementation(async (input) =>
        String(input).startsWith(`${API}?`)
          ? json({ items: QUEUE, nextCursor: null })
          : json({ title: 'Not found' }, 404),
      );
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("shows each report's source, and a block's reason", async () => {
    renderPage();

    const blocked = within(await rowOf('Nile Films'));
    expect(blocked.getByText('From a block')).toBeInTheDocument();
    expect(blocked.getByText('Harassment or abuse')).toBeInTheDocument();

    expect(within(await rowOf('Delta Ads')).getByText('Direct report')).toBeInTheDocument();
    expect(within(await rowOf('Cairo Casting')).getByText('RUDE_ON_SET')).toBeInTheDocument();
    expect(within(await rowOf('Giza Studios')).getByText('No reason given')).toBeInTheDocument();

    const matched = within(await rowOf('Sphinx Media'));
    expect(matched.getByText('Direct report')).toBeInTheDocument();
    expect(matched.getByText('Harassment or abuse')).toBeInTheDocument();
    expect(within(await rowOf('Delta Ads')).queryByText('No reason given')).toBeNull();
  });

  it("shows a block report's source and reason in the drawer, with the producer's blocks", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByText('Nile Films'));
    const drawer = await screen.findByRole('dialog');

    expect(within(drawer).getByTestId('report-source')).toHaveTextContent('From a block');
    expect(within(drawer).getByTestId('report-block-reason')).toHaveTextContent(
      'Harassment or abuse',
    );
    expect(within(drawer).getByRole('link', { name: /Blocks of this producer/ })).toHaveAttribute(
      'href',
      '/talent-blocks?producerId=pp-nile',
    );
  });

  it('shows the block reason on a direct report that a later block matched', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByText('Sphinx Media'));
    const drawer = await screen.findByRole('dialog');

    expect(within(drawer).getByTestId('report-source')).toHaveTextContent('Direct report');
    expect(within(drawer).getByTestId('report-block-reason')).toHaveTextContent(
      'Harassment or abuse',
    );
    expect(within(drawer).getByRole('link', { name: /Blocks of this producer/ })).toHaveAttribute(
      'href',
      '/talent-blocks?producerId=pp-sphinx',
    );
  });

  it('shows no block details on a direct report that no block matched', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByText('Delta Ads'));
    const drawer = await screen.findByRole('dialog');

    expect(within(drawer).getByTestId('report-source')).toHaveTextContent('Direct report');
    expect(within(drawer).queryByTestId('report-block-reason')).not.toBeInTheDocument();
    expect(within(drawer).queryByRole('link', { name: /Blocks of this producer/ })).toBeNull();
  });

  it('filters the queue by source', async () => {
    const user = userEvent.setup();
    renderPage();
    await rowOf('Nile Films');
    expect(reads()[0].has('source')).toBe(false);

    await user.click(screen.getByRole('combobox', { name: 'Source' }));
    await user.click(await screen.findByTitle('From a block'));

    expect(window.location.search).toBe('?source=BLOCK');
    await waitFor(() => expect(reads().at(-1)?.get('source')).toBe('BLOCK'));
  });

  it('reads the source filter from the URL', async () => {
    window.history.replaceState(null, '', '/reports?source=DIRECT');
    renderPage();
    await rowOf('Nile Films');
    expect(reads()[0].get('source')).toBe('DIRECT');
  });

  it('ignores a source in the URL that the API does not know', async () => {
    window.history.replaceState(null, '', '/reports?source=AUTO');
    renderPage();
    await rowOf('Nile Films');
    expect(reads()[0].has('source')).toBe(false);
  });

  describe('a link to one report', () => {
    it('opens the linked report from the whole queue, and closing forgets the link', async () => {
      window.history.replaceState(null, '', reportPath('r-matched'));
      const user = userEvent.setup();
      renderPage();

      const drawer = await screen.findByRole('dialog');
      expect(within(drawer).getByText('Sphinx Media')).toBeInTheDocument();
      // Any status: a decided report is still found.
      expect(reads()[0].has('status')).toBe(false);

      await user.click(within(drawer).getByRole('button', { name: 'Close' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(new URLSearchParams(window.location.search).has('report')).toBe(false);
    });

    it('keeps loading the queue until the linked report turns up', async () => {
      const later = report({
        id: 'r-later',
        subjectId: 'pp-lotus',
        subject: { ...report({}).subject, title: 'Lotus Pictures' },
      });
      fetchMock.mockImplementation(async (input) =>
        new URL(String(input)).searchParams.get('cursor') === 'c2'
          ? page([later])
          : page(QUEUE, 'c2'),
      );
      window.history.replaceState(null, '', reportPath('r-later'));
      renderPage();

      const drawer = await screen.findByRole('dialog');
      expect(within(drawer).getByText('Lotus Pictures')).toBeInTheDocument();
      expect(reads().map((q) => q.get('cursor'))).toEqual([null, 'c2']);
    });

    it('says so when the linked report is not in the queue', async () => {
      window.history.replaceState(null, '', reportPath('r-gone'));
      renderPage();

      expect(await screen.findByText('Could not find the linked report')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
