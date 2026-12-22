import { ROUTES } from '@/lib/routes';
import { AdminQueueKeys, type AdminQueue, type AdminQueueKey } from '@/shared';

// The four decision queues as the Control Room presents them: names, routes,
// order, and the small summaries the sidebar, drawer and Command Center share
// (so every surface tells the same story from the same /metrics/queues read).

export interface QueueMeta {
  /** Sidebar / page name. */
  label: string;
  /** Mono slate label on the Command Center card. */
  slate: string;
  route: string;
}

export const QUEUE_META: Record<AdminQueueKey, QueueMeta> = {
  [AdminQueueKeys.PROJECTS]: { label: 'Project review', slate: 'Projects', route: ROUTES.PROJECTS },
  [AdminQueueKeys.VERIFICATIONS]: {
    label: 'Verifications',
    slate: 'Verifications',
    route: ROUTES.VERIFICATIONS,
  },
  [AdminQueueKeys.REPORTS]: { label: 'Reports', slate: 'Reports', route: ROUTES.REPORTS },
  [AdminQueueKeys.BOOKING_ATTENTION]: {
    label: 'Bookings attention',
    slate: 'Bookings',
    route: ROUTES.BOOKINGS_ATTENTION,
  },
};

/** The order an operator works the queues. */
export const QUEUE_ORDER: readonly AdminQueueKey[] = [
  AdminQueueKeys.PROJECTS,
  AdminQueueKeys.VERIFICATIONS,
  AdminQueueKeys.REPORTS,
  AdminQueueKeys.BOOKING_ATTENTION,
];

export function orderQueues(queues: readonly AdminQueue[]): AdminQueue[] {
  return QUEUE_ORDER.flatMap((key) => queues.filter((q) => q.key === key));
}

export function findQueue(
  queues: readonly AdminQueue[] | undefined,
  key: AdminQueueKey,
): AdminQueue | undefined {
  return queues?.find((q) => q.key === key);
}

export type BadgeTone = 'tally' | 'neutral';

export interface NavBadge {
  value: number;
  tone: BadgeTone;
  /** Screen-reader text, e.g. "3 overdue" or "5 open". */
  label: string;
}

/** Sidebar count: overdue in tally red when any, else the open count, else nothing. */
export function navBadge(queue: AdminQueue | undefined): NavBadge | null {
  if (!queue) return null;
  if (queue.overdue > 0) {
    return { value: queue.overdue, tone: 'tally', label: `${queue.overdue} overdue` };
  }
  if (queue.open > 0) return { value: queue.open, tone: 'neutral', label: `${queue.open} open` };
  return null;
}

/**
 * Sidebar count for something that is not a queue (UX phase B8: open support
 * requests): a neutral open count, or nothing when there is none or the API
 * predates it.
 */
export function openCountBadge(open: number | undefined): NavBadge | null {
  if (!open || open <= 0) return null;
  return { value: open, tone: 'neutral', label: `${open} open` };
}

/** "2 overdue · 1 at risk", "1 at risk", "Within SLA" or "Clear". */
export function queueStatusLine(queue: Pick<AdminQueue, 'open' | 'overdue' | 'atRisk'>): string {
  if (queue.open === 0) return 'Clear';
  const parts = [
    queue.overdue > 0 ? `${queue.overdue} overdue` : null,
    queue.atRisk > 0 ? `${queue.atRisk} at risk` : null,
  ].filter((p): p is string => p !== null);
  return parts.length > 0 ? parts.join(' · ') : 'Within SLA';
}

export interface NeedsYouSummary {
  open: number;
  overdue: number;
  atRisk: number;
  /** Where "Review" should go: most overdue queue, else most at risk, else null. */
  focus: AdminQueueKey | null;
}

export function summarizeNeedsYou(queues: readonly AdminQueue[]): NeedsYouSummary {
  const ordered = orderQueues(queues);
  const sum = (pick: (q: AdminQueue) => number) => ordered.reduce((n, q) => n + pick(q), 0);
  const top = (pick: (q: AdminQueue) => number) =>
    ordered.reduce<AdminQueue | null>(
      (best, q) => (pick(q) > (best ? pick(best) : 0) ? q : best),
      null,
    );
  const focus = top((q) => q.overdue) ?? top((q) => q.atRisk);
  return {
    open: sum((q) => q.open),
    overdue: sum((q) => q.overdue),
    atRisk: sum((q) => q.atRisk),
    focus: focus?.key ?? null,
  };
}
