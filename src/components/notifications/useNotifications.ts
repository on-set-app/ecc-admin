'use client';

import { useEffect, useMemo, useRef } from 'react';

import { useActivityQuery } from '@/api/metrics';
import {
  checkFresh,
  isUnread,
  newestAt,
  notifyingItems,
  useNotificationReadStore,
} from '@/lib/notifications';
import { playCue, SoundCues } from '@/lib/sound';
import type { ActivityItem } from '@/shared';

export interface NotificationFeed {
  items: ActivityItem[];
  unreadCount: number;
  lastSeenAt: number | null;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  markAllRead: () => void;
}

/**
 * Everything the shell needs about notifications, in one place: notifying
 * items from the shared activity poll, per-viewer read state, and the chime.
 * Call it once (the shell does) — the chime fires when a poll brings a
 * notifying item newer than anything seen this session. The first load only
 * sets the mark, so opening the admin is silent (and the engine stays silent
 * until the operator has interacted with the page anyway).
 */
export function useNotificationFeed(): NotificationFeed {
  const activity = useActivityQuery();
  const lastSeenAt = useNotificationReadStore((s) => s.lastSeenAt);
  const markRead = useNotificationReadStore((s) => s.markAllRead);
  const items = useMemo(() => notifyingItems(activity.data?.items), [activity.data]);
  const unreadCount = useMemo(
    () => items.filter((i) => isUnread(i, lastSeenAt)).length,
    [items, lastSeenAt],
  );

  const highWater = useRef<number | null>(null);
  useEffect(() => {
    if (!activity.data) return;
    const check = checkFresh(highWater.current, items);
    highWater.current = check.highWater;
    if (check.fresh) playCue(SoundCues.CHIME);
  }, [activity.data, items]);

  const { refetch } = activity;
  return {
    items,
    unreadCount,
    lastSeenAt,
    isLoading: activity.isPending,
    isError: activity.isError,
    refetch: () => void refetch(),
    // Mark by the newest item's server time, not the local clock: a laptop
    // running fast must not silently swallow the next few arrivals.
    markAllRead: () => markRead(newestAt(items) ?? Date.now()),
  };
}
