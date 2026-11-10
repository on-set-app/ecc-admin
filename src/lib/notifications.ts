import { create } from 'zustand';

import { ActivityKinds, type ActivityItem, type ActivityKind } from '@/shared';

import { isNotifyingKind } from './activity';

// =============================================================================
// Notification read state is a per-viewer convenience: one "last seen"
// instant in localStorage. Storage can be missing or blocked (private window,
// cleared site data), so every access is guarded and the drawer still works.
// =============================================================================

export const NOTIFICATIONS_LAST_SEEN_KEY = 'ecc-admin.notifications.last-seen';

export const NotificationTabs = {
  ALL: 'all',
  PROJECTS: 'projects',
  REPORTS: 'reports',
  VERIFICATIONS: 'verifications',
} as const satisfies Record<string, string>;
export type NotificationTab = (typeof NotificationTabs)[keyof typeof NotificationTabs];

const TAB_OF_KIND: Partial<Record<ActivityKind, NotificationTab>> = {
  [ActivityKinds.PROJECT_SUBMITTED]: NotificationTabs.PROJECTS,
  [ActivityKinds.REPORT_FILED]: NotificationTabs.REPORTS,
  [ActivityKinds.VERIFICATION_SUBMITTED]: NotificationTabs.VERIFICATIONS,
};

export function readLastSeen(storage: Storage | undefined = safeLocalStorage()): number | null {
  try {
    const raw = storage?.getItem(NOTIFICATIONS_LAST_SEEN_KEY);
    const value = raw ? Number(raw) : Number.NaN;
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function writeLastSeen(
  epochMs: number,
  storage: Storage | undefined = safeLocalStorage(),
): void {
  try {
    storage?.setItem(NOTIFICATIONS_LAST_SEEN_KEY, String(epochMs));
  } catch {
    // Read state is a convenience; the in-memory value still applies this session.
  }
}

function safeLocalStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

interface NotificationReadState {
  lastSeenAt: number | null;
  markAllRead: (epochMs: number) => void;
}

export const useNotificationReadStore = create<NotificationReadState>()((set) => ({
  lastSeenAt: readLastSeen(),
  markAllRead: (epochMs) => {
    writeLastSeen(epochMs);
    set({ lastSeenAt: epochMs });
  },
}));

const atMs = (item: Pick<ActivityItem, 'at'>): number => {
  const ms = Date.parse(item.at);
  return Number.isFinite(ms) ? ms : 0;
};

export function notifyingItems(items: readonly ActivityItem[] | undefined): ActivityItem[] {
  return (items ?? []).filter((i) => isNotifyingKind(i.kind));
}

export function isUnread(item: Pick<ActivityItem, 'at'>, lastSeenAt: number | null): boolean {
  return lastSeenAt === null || atMs(item) > lastSeenAt;
}

export function tabOf(kind: ActivityKind): NotificationTab | null {
  return TAB_OF_KIND[kind] ?? null;
}

export function itemsForTab(items: readonly ActivityItem[], tab: NotificationTab): ActivityItem[] {
  return tab === NotificationTabs.ALL ? [...items] : items.filter((i) => tabOf(i.kind) === tab);
}

export function newestAt(items: readonly Pick<ActivityItem, 'at'>[]): number | null {
  return items.reduce<number | null>((max, i) => Math.max(max ?? 0, atMs(i)), null);
}

export interface FreshCheck {
  /** Play the chime: a notifying item newer than anything seen this session. */
  fresh: boolean;
  /** The new high-water mark (0 when loaded but empty). */
  highWater: number;
}

/**
 * `previous` is null until the first successful load; that load only sets
 * the high-water mark, so opening the admin never chimes.
 */
export function checkFresh(
  previous: number | null,
  notifying: readonly Pick<ActivityItem, 'at'>[],
): FreshCheck {
  const newest = newestAt(notifying) ?? 0;
  if (previous === null) return { fresh: false, highWater: newest };
  return { fresh: newest > previous, highWater: Math.max(previous, newest) };
}
