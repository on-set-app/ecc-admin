import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ActivityFeed, ActivityItem } from '@/shared';

const mocks = vi.hoisted(() => ({
  apiRequest: vi.fn(),
  playCue: vi.fn(() => true),
}));

vi.mock('@/lib/api', () => ({ apiRequest: mocks.apiRequest }));
vi.mock('@/lib/sound', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/sound')>()),
  playCue: mocks.playCue,
}));

import { useNotificationReadStore } from '@/lib/notifications';

import { useNotificationFeed } from './useNotifications';

const item = (kind: ActivityItem['kind'], at: string): ActivityItem => ({
  id: `${kind}:${at}`,
  kind,
  at,
  actor: 'سارة',
  target: 'Crossroads',
  action: null,
  tag: null,
  typeKey: null,
  subject: null,
});
const feed = (...items: ActivityItem[]): ActivityFeed => ({ items, nextBefore: null });

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useNotificationFeed', () => {
  beforeEach(() => {
    mocks.apiRequest.mockReset();
    mocks.playCue.mockClear();
    useNotificationReadStore.setState({ lastSeenAt: null });
  });

  it('stays silent on the first load and chimes exactly once for a newer notifying item', async () => {
    const T1 = '2026-11-10T08:00:00Z';
    const T2 = '2026-11-10T09:00:00Z';
    mocks.apiRequest
      .mockResolvedValueOnce(feed(item('reportFiled', T1), item('application', T2)))
      .mockResolvedValueOnce(feed(item('reportFiled', T1)))
      .mockResolvedValueOnce(feed(item('projectSubmitted', T2), item('reportFiled', T1)))
      .mockResolvedValue(feed(item('projectSubmitted', T2), item('reportFiled', T1)));

    const { result } = renderHook(() => useNotificationFeed(), { wrapper });
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    expect(mocks.playCue).not.toHaveBeenCalled();
    expect(result.current.unreadCount).toBe(1);

    // A poll with nothing new: still silent.
    await act(async () => result.current.refetch());
    await waitFor(() => expect(mocks.apiRequest).toHaveBeenCalledTimes(2));
    expect(mocks.playCue).not.toHaveBeenCalled();

    // A newer notifying item arrives: one chime.
    await act(async () => result.current.refetch());
    await waitFor(() => expect(result.current.items).toHaveLength(2));
    expect(mocks.playCue).toHaveBeenCalledTimes(1);
    expect(mocks.playCue).toHaveBeenCalledWith('chime');

    // The same items again: no second chime.
    await act(async () => result.current.refetch());
    await waitFor(() => expect(mocks.apiRequest).toHaveBeenCalledTimes(4));
    expect(mocks.playCue).toHaveBeenCalledTimes(1);
  });

  it('marks everything read up to the newest item', async () => {
    mocks.apiRequest.mockResolvedValue(feed(item('reportFiled', '2026-11-10T08:00:00Z')));
    const { result } = renderHook(() => useNotificationFeed(), { wrapper });
    await waitFor(() => expect(result.current.unreadCount).toBe(1));
    act(() => result.current.markAllRead());
    expect(result.current.unreadCount).toBe(0);
    expect(useNotificationReadStore.getState().lastSeenAt).toBe(Date.parse('2026-11-10T08:00:00Z'));
  });
});
