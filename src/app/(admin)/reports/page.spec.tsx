import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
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

/** Reads of one report (GET /admin/reports/:id), by id. */
const singleReads = () =>
  fetchMock.mock.calls
    .map(([url]) => new URL(String(url)).pathname)
    .filter((path) => path.includes('/admin/reports/'))
    .map((path) => decodeURIComponent(path.split('/admin/reports/')[1]));

/** A report that is not in the queue's first page (a recent NORMAL one, say). */
const LATER = report({
  id: 'r-later',
  subjectId: 'pp-lotus',
  subject: { ...report({}).subject, title: 'Lotus Pictures' },
});

/** Set per test: what GET /admin/reports/:id answers. */
let answerOne: (id: string) => Response;

describe('/reports', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/reports');
    replace.mockClear();
    answerOne = (id) =>
      id === LATER.id
        ? json(LATER)
        : json({ code: 'NOT_FOUND', status: 404, title: 'Report not found' }, 404);
    fetchMock.mockReset().mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith(`${API}?`)) return json({ items: QUEUE, nextCursor: null });
      if (url.startsWith(`${API}/`))
        return answerOne(decodeURIComponent(url.slice(API.length + 1)));
      return json({ title: 'Not found' }, 404);
    });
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
    it('reads the linked report directly and opens it, whatever the queue shows', async () => {
      window.history.replaceState(null, '', reportPath(LATER.id));
      renderPage();

      const drawer = await screen.findByRole('dialog');
      expect(within(drawer).getByText('Lotus Pictures')).toBeInTheDocument();
      expect(singleReads()).toEqual([LATER.id]);
      // One queue page only: nothing pages through the queue looking for it.
      expect(reads().map((q) => q.get('cursor'))).toEqual([null]);
    });

    it('closes at once, before the navigation that forgets the link lands', async () => {
      window.history.replaceState(null, '', reportPath(LATER.id));
      const user = userEvent.setup();
      renderPage();
      const drawer = await screen.findByRole('dialog');

      // Hold the old URL, as Next does until its navigation finishes.
      replace.mockImplementationOnce(() => {});
      await user.click(within(drawer).getByRole('button', { name: 'Close' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(new URLSearchParams(window.location.search).get('report')).toBe(LATER.id);
      expect(replace).toHaveBeenLastCalledWith('/reports?status=ALL');
    });

    it('opens the same link again once the URL has dropped it (Back after closing)', async () => {
      window.history.replaceState(null, '', reportPath(LATER.id));
      const user = userEvent.setup();
      renderPage();
      const drawer = await screen.findByRole('dialog');

      await user.click(within(drawer).getByRole('button', { name: 'Close' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(new URLSearchParams(window.location.search).has('report')).toBe(false);

      // Back to the linked URL, on the same mounted page.
      act(() => replace(reportPath(LATER.id)));
      expect(await screen.findByRole('dialog')).toHaveTextContent('Lotus Pictures');
    });

    it('says so when no report has the linked id', async () => {
      window.history.replaceState(null, '', reportPath('r-gone'));
      renderPage();

      expect(await screen.findByText('Could not find the linked report')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(singleReads()).toEqual(['r-gone']);
    });

    it('offers a retry when the read fails, without asking again on its own', async () => {
      answerOne = () => json({ code: 'INTERNAL_ERROR', status: 500, title: 'Boom' }, 500);
      window.history.replaceState(null, '', reportPath(LATER.id));
      const user = userEvent.setup();
      renderPage();

      expect(await screen.findByText('Could not load the linked report')).toBeInTheDocument();
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(singleReads()).toHaveLength(1);

      answerOne = () => json(LATER);
      await user.click(screen.getByRole('button', { name: 'Try again' }));
      expect(await screen.findByRole('dialog')).toHaveTextContent('Lotus Pictures');
      expect(singleReads()).toHaveLength(2);
    });

    it('ignores an empty link', async () => {
      window.history.replaceState(null, '', '/reports?report=');
      renderPage();
      await rowOf('Nile Films');

      expect(singleReads()).toEqual([]);
      expect(screen.queryByText(/linked report/)).not.toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
