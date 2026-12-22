import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createQueryClient } from '@/lib/queryClient';
import type { AdminSupportRequestListResult, AdminSupportRequestView } from '@/shared';

import { METRICS_QUERY_KEYS } from './metrics';
import {
  SUPPORT_REQUEST_QUERY_KEYS,
  supportRequestsPath,
  useResolveSupportRequestMutation,
  useSupportRequestQuery,
  useSupportRequestsQuery,
} from './supportRequests';

vi.mock('@/lib/sound', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/sound')>()),
  playCue: vi.fn(),
}));

const API = 'http://localhost:3000/v1/admin/support-requests';

const REQUEST: AdminSupportRequestView = {
  id: 'sr-1',
  subject: 'Cannot upload my reel',
  message: 'The upload stops at 90%.\nAndroid 14.',
  flagged: false,
  status: 'OPEN',
  createdAt: '2026-12-22T10:00:00.000Z',
  resolvedAt: null,
  resolvedBy: null,
  resolutionNote: null,
  requester: { userId: 'u-sara', role: 'TALENT', name: 'Sara Adel', email: 'sara@example.com' },
};

const fetchMock = vi.fn<typeof fetch>();

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function wrapperFor(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

const urls = () => fetchMock.mock.calls.map(([input]) => String(input));

describe('supportRequestsPath', () => {
  it('asks for one status at the page size, with the cursor when paging', () => {
    expect(supportRequestsPath('OPEN')).toBe('/admin/support-requests?status=OPEN&limit=50');
    expect(supportRequestsPath('RESOLVED', 'c2')).toBe(
      '/admin/support-requests?status=RESOLVED&cursor=c2&limit=50',
    );
  });
});

describe('support request hooks', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('pages the list with the cursor the API returns, and stops on a null one', async () => {
    const pages: Record<string, AdminSupportRequestListResult> = {
      first: { items: [REQUEST], nextCursor: 'c2' },
      second: { items: [{ ...REQUEST, id: 'sr-2' }], nextCursor: null },
    };
    fetchMock.mockImplementation(async (input) =>
      json(String(input).includes('cursor=c2') ? pages.second : pages.first),
    );
    const { result } = renderHook(() => useSupportRequestsQuery('OPEN'), {
      wrapper: wrapperFor(createQueryClient()),
    });

    await waitFor(() => expect(result.current.hasNextPage).toBe(true));
    await act(() => result.current.fetchNextPage());
    await waitFor(() =>
      expect(result.current.data?.pages.flatMap((p) => p.items).map((r) => r.id)).toEqual([
        'sr-1',
        'sr-2',
      ]),
    );
    expect(result.current.hasNextPage).toBe(false);
    expect(urls()).toEqual([
      `${API}?status=OPEN&limit=50`,
      `${API}?status=OPEN&cursor=c2&limit=50`,
    ]);
  });

  it('reads one request by its encoded id, and nothing without one', async () => {
    fetchMock.mockImplementation(async () => json(REQUEST));
    const client = createQueryClient();
    const none = renderHook(() => useSupportRequestQuery(null), { wrapper: wrapperFor(client) });
    expect(none.result.current.fetchStatus).toBe('idle');

    const { result } = renderHook(() => useSupportRequestQuery('sr/1'), {
      wrapper: wrapperFor(client),
    });
    await waitFor(() => expect(result.current.data).toEqual(REQUEST));
    expect(urls()).toEqual([`${API}/sr%2F1`]);
  });

  it('resolves with the note, then refreshes the inbox and the Control Room counts', async () => {
    fetchMock.mockImplementation(async () =>
      json({ ...REQUEST, status: 'RESOLVED', resolutionNote: 'Sent the upload guide.' }),
    );
    const client = createQueryClient();
    client.setQueryData(SUPPORT_REQUEST_QUERY_KEYS.list('OPEN'), { pages: [], pageParams: [] });
    client.setQueryData(SUPPORT_REQUEST_QUERY_KEYS.one('sr-1'), REQUEST);
    client.setQueryData(METRICS_QUERY_KEYS.queues, { queues: [], openSupportRequests: 1 });
    const { result } = renderHook(() => useResolveSupportRequestMutation(), {
      wrapper: wrapperFor(client),
    });

    await act(() =>
      result.current.mutateAsync({ id: 'sr-1', input: { note: 'Sent the upload guide.' } }),
    );

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(`${API}/sr-1/resolve`);
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({ note: 'Sent the upload guide.' });
    await waitFor(() => {
      expect(client.getQueryState(SUPPORT_REQUEST_QUERY_KEYS.list('OPEN'))?.isInvalidated).toBe(
        true,
      );
      expect(client.getQueryState(SUPPORT_REQUEST_QUERY_KEYS.one('sr-1'))?.isInvalidated).toBe(
        true,
      );
      expect(client.getQueryState(METRICS_QUERY_KEYS.queues)?.isInvalidated).toBe(true);
    });
  });
});
