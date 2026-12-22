import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import toast from 'react-hot-toast';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createQueryClient } from '@/lib/queryClient';
import { supportRequestPath } from '@/lib/routes';
import type { AdminSupportRequestListResult, AdminSupportRequestView } from '@/shared';
import { replace } from '@/test/urlRouter';

import SupportRequestsPage from './page';

// The status filter and a link to one request live in the URL.
vi.mock('next/navigation', async () => (await import('@/test/urlRouter')).navigation);
vi.mock('react-hot-toast', () => ({
  default: { promise: (p: Promise<unknown>) => p, success: vi.fn(), error: vi.fn() },
}));
vi.mock('@/lib/sound', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/sound')>()),
  playCue: vi.fn(),
}));

vi.setConfig({ testTimeout: 20_000 });

const API = 'http://localhost:3000/v1/admin/support-requests';

const request = (overrides: Partial<AdminSupportRequestView>): AdminSupportRequestView => ({
  id: 'sr-reel',
  subject: 'Cannot upload my reel',
  message: 'The upload stops at 90%.\nAndroid 14.',
  flagged: false,
  status: 'OPEN',
  createdAt: '2026-12-22T10:00:00.000Z',
  resolvedAt: null,
  resolvedBy: null,
  resolutionNote: null,
  requester: { userId: 'u-sara', role: 'TALENT', name: 'Sara Adel', email: 'sara@example.com' },
  ...overrides,
});

const REEL = request({});
const FLAGGED = request({
  id: 'sr-call',
  subject: 'Please call me',
  message: 'My number is [hidden], call me about my booking.',
  flagged: true,
  requester: { userId: 'u-nile', role: 'PRODUCER', name: 'Nile Films', email: null },
});
const LATER_PAGE = request({ id: 'sr-later', subject: 'Wrong governorate on my profile' });
const RESOLVED = request({
  id: 'sr-done',
  subject: 'Change my email',
  status: 'RESOLVED',
  resolvedAt: '2026-12-22T12:00:00.000Z',
  resolvedBy: { userId: 'adm-1', email: 'ops@example.com' },
  resolutionNote: 'Explained the email change steps.',
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

/** Set per test: what GET /admin/support-requests/:id answers. */
let answerOne: (id: string) => Response;

const fetchMock = vi.fn<typeof fetch>();

function listFor(url: URL): AdminSupportRequestListResult {
  if (url.searchParams.get('status') === 'RESOLVED') return { items: [RESOLVED], nextCursor: null };
  if (url.searchParams.get('cursor') === 'c2') return { items: [LATER_PAGE], nextCursor: null };
  return { items: [REEL, FLAGGED], nextCursor: 'c2' };
}

/** The query of each list read, in order. */
const listReads = () =>
  fetchMock.mock.calls
    .map(([input]) => new URL(String(input)))
    .filter((url) => url.pathname.endsWith('/admin/support-requests'))
    .map((url) => url.searchParams);

const resolveCalls = () =>
  fetchMock.mock.calls
    .filter(([, init]) => init?.method === 'POST')
    .map(([input, init]) => ({ url: String(input), body: JSON.parse(String(init?.body)) }));

function renderPage() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <SupportRequestsPage />
    </QueryClientProvider>,
  );
}

const rowOf = async (subject: string) => (await screen.findByText(subject)).closest('tr')!;

describe('/support-requests', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/support-requests');
    replace.mockClear();
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.error).mockClear();
    answerOne = (id) =>
      id === LATER_PAGE.id
        ? json(LATER_PAGE)
        : json({ code: 'NOT_FOUND', status: 404, title: 'Support request not found' }, 404);
    fetchMock.mockReset().mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (init?.method === 'POST') {
        const id = decodeURIComponent(url.pathname.split('/').at(-2)!);
        const body = JSON.parse(String(init.body)) as { note?: string };
        return json({
          ...REEL,
          id,
          status: 'RESOLVED',
          resolvedAt: '2026-12-22T13:00:00.000Z',
          resolvedBy: { userId: 'adm-1', email: 'admin@onset.dev' },
          resolutionNote: body.note ?? null,
        });
      }
      if (url.pathname.endsWith('/admin/support-requests')) return json(listFor(url));
      if (url.pathname.startsWith('/v1/admin/support-requests/'))
        return answerOne(decodeURIComponent(url.pathname.split('/').at(-1)!));
      return json({ title: 'Not found' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('lists the open requests, oldest first, with who sent them', async () => {
    renderPage();

    const reel = within(await rowOf('Cannot upload my reel'));
    expect(reel.getByText('Sara Adel')).toBeInTheDocument();
    expect(reel.getByText('Talent · sara@example.com')).toBeInTheDocument();
    expect(reel.getByText('Open')).toBeInTheDocument();

    const call = within(await rowOf('Please call me'));
    expect(call.getByText('flagged')).toBeInTheDocument();
    expect(call.getByText('Producer')).toBeInTheDocument();

    expect(listReads()[0].get('status')).toBe('OPEN');
    expect(listReads()[0].has('cursor')).toBe(false);
  });

  it('loads the next page with the cursor the API returned', async () => {
    const user = userEvent.setup();
    renderPage();
    await rowOf('Cannot upload my reel');

    await user.click(screen.getByRole('button', { name: 'Load more' }));

    expect(await screen.findByText('Wrong governorate on my profile')).toBeInTheDocument();
    expect(listReads().at(-1)?.get('cursor')).toBe('c2');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull());
  });

  it('switches to the resolved requests through the URL', async () => {
    const user = userEvent.setup();
    renderPage();
    await rowOf('Cannot upload my reel');

    await user.click(screen.getByText('Resolved'));

    expect(window.location.search).toBe('?status=RESOLVED');
    const done = within(await rowOf('Change my email'));
    expect(done.getByText('ops@example.com')).toBeInTheDocument();
    expect(listReads().at(-1)?.get('status')).toBe('RESOLVED');
  });

  it('opens a request with its message as written, and a flagged one says so', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByText('Cannot upload my reel'));
    let drawer = await screen.findByRole('dialog');
    const message = within(drawer).getByTestId('support-message');
    expect(message.textContent).toBe('The upload stops at 90%.\nAndroid 14.');
    expect(message).toHaveStyle({ whiteSpace: 'pre-wrap' });
    expect(within(drawer).getByRole('link', { name: 'Sara Adel' })).toHaveAttribute(
      'href',
      '/users/u-sara',
    );
    expect(within(drawer).queryByTestId('support-flagged')).toBeNull();
    expect(within(drawer).queryByTestId('support-resolution')).toBeNull();

    await user.click(within(drawer).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await user.click(await screen.findByText('Please call me'));
    drawer = await screen.findByRole('dialog');
    expect(within(drawer).getByTestId('support-flagged')).toHaveTextContent(
      'Contact details were hidden',
    );
  });

  it('resolves a request with a trimmed note', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByText('Cannot upload my reel'));
    const drawer = await screen.findByRole('dialog');
    await user.click(within(drawer).getByRole('button', { name: /Resolve/ }));
    const modal = (await screen.findAllByRole('dialog')).find((d) =>
      within(d).queryByText('Resolve support request'),
    )!;
    await user.type(
      within(modal).getByRole('textbox', { name: 'Note (internal)' }),
      '  Sent the upload guide.  ',
    );
    await user.click(within(modal).getByRole('button', { name: 'Resolve' }));

    await waitFor(() =>
      expect(resolveCalls()).toEqual([
        { url: `${API}/sr-reel/resolve`, body: { note: 'Sent the upload guide.' } },
      ]),
    );
    expect(toast.success).toHaveBeenCalledWith('Support request resolved');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('resolves without a note when none is given', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByText('Please call me'));
    const drawer = await screen.findByRole('dialog');
    await user.click(within(drawer).getByRole('button', { name: /Resolve/ }));
    const modal = (await screen.findAllByRole('dialog')).find((d) =>
      within(d).queryByText('Resolve support request'),
    )!;
    await user.click(within(modal).getByRole('button', { name: 'Resolve' }));

    await waitFor(() =>
      expect(resolveCalls()).toEqual([{ url: `${API}/sr-call/resolve`, body: {} }]),
    );
  });

  it('shows how a resolved request was resolved, with nothing left to do', async () => {
    window.history.replaceState(null, '', '/support-requests?status=RESOLVED');
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByText('Change my email'));
    const drawer = await screen.findByRole('dialog');
    const resolution = within(drawer).getByTestId('support-resolution');
    expect(resolution).toHaveTextContent('by ops@example.com');
    expect(resolution).toHaveTextContent('Explained the email change steps.');
    expect(within(drawer).queryByRole('button', { name: /Resolve/ })).toBeNull();
  });

  describe('a link to one request', () => {
    it('reads the linked request directly and opens it', async () => {
      window.history.replaceState(null, '', supportRequestPath(LATER_PAGE.id));
      renderPage();

      const drawer = await screen.findByRole('dialog');
      expect(within(drawer).getByTestId('support-message').textContent).toBe(LATER_PAGE.message);
      expect(drawer).toHaveTextContent('Wrong governorate on my profile');
    });

    it('drops the link from the URL on close', async () => {
      window.history.replaceState(null, '', supportRequestPath(LATER_PAGE.id));
      const user = userEvent.setup();
      renderPage();
      const drawer = await screen.findByRole('dialog');

      await user.click(within(drawer).getByRole('button', { name: 'Close' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(new URLSearchParams(window.location.search).has('request')).toBe(false);
    });

    it('says so when no request has the linked id', async () => {
      window.history.replaceState(null, '', supportRequestPath('sr-gone'));
      renderPage();

      expect(
        await screen.findByText('Could not find the linked support request'),
      ).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });
});
