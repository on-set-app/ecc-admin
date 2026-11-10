import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api';
import {
  ACTIVITY_DEFAULT_LIMIT,
  type ActivityFeed,
  type AdminQueues,
  type MetricsFunnel,
  type MetricsGeo,
  type MetricsOverview,
  type MetricsRange,
  type MetricsTeam,
} from '@/shared';

// /v1/admin/metrics/** — read-only Control Room aggregates. Queues and the
// activity feed are "live" (30 s poll, paused while the tab is hidden);
// the rest change slowly and poll every 5 minutes.

export const LIVE_POLL_MS = 30_000;
export const AGGREGATE_POLL_MS = 5 * 60_000;

export const METRICS_QUERY_KEYS = {
  all: ['admin', 'metrics'] as const,
  queues: ['admin', 'metrics', 'queues'] as const,
  activity: (limit: number) => ['admin', 'metrics', 'activity', limit] as const,
  overview: (range: MetricsRange) => ['admin', 'metrics', 'overview', range] as const,
  funnel: (range: MetricsRange) => ['admin', 'metrics', 'funnel', range] as const,
  geo: ['admin', 'metrics', 'geo'] as const,
  team: (range: MetricsRange) => ['admin', 'metrics', 'team', range] as const,
};

const live = {
  refetchInterval: LIVE_POLL_MS,
  refetchIntervalInBackground: false,
  staleTime: LIVE_POLL_MS / 2,
} as const;

const aggregate = {
  refetchInterval: AGGREGATE_POLL_MS,
  refetchIntervalInBackground: false,
  staleTime: AGGREGATE_POLL_MS,
} as const;

/**
 * Range switches keep the previous range on screen (dimmed via
 * `isPlaceholderData`) instead of flashing skeletons; charts key their
 * entrance on the range in the *response*, so they redraw once, when the
 * new range actually arrives.
 */
const ranged = { ...aggregate, placeholderData: keepPreviousData } as const;

export function useQueuesQuery() {
  return useQuery({
    queryKey: METRICS_QUERY_KEYS.queues,
    queryFn: () => apiRequest<AdminQueues>('/admin/metrics/queues'),
    ...live,
  });
}

/** Newest first. Polls the first page only; older pages are not needed live. */
export function useActivityQuery(limit = ACTIVITY_DEFAULT_LIMIT) {
  return useQuery({
    queryKey: METRICS_QUERY_KEYS.activity(limit),
    queryFn: () => apiRequest<ActivityFeed>(`/admin/metrics/activity?limit=${limit}`),
    ...live,
  });
}

export function useOverviewQuery(range: MetricsRange) {
  return useQuery({
    queryKey: METRICS_QUERY_KEYS.overview(range),
    queryFn: () =>
      apiRequest<MetricsOverview>(`/admin/metrics/overview?range=${encodeURIComponent(range)}`),
    ...ranged,
  });
}

export function useFunnelQuery(range: MetricsRange) {
  return useQuery({
    queryKey: METRICS_QUERY_KEYS.funnel(range),
    queryFn: () =>
      apiRequest<MetricsFunnel>(`/admin/metrics/funnel?range=${encodeURIComponent(range)}`),
    ...ranged,
  });
}

export function useGeoQuery() {
  return useQuery({
    queryKey: METRICS_QUERY_KEYS.geo,
    queryFn: () => apiRequest<MetricsGeo>('/admin/metrics/geo'),
    ...aggregate,
  });
}

export function useTeamQuery(range: MetricsRange) {
  return useQuery({
    queryKey: METRICS_QUERY_KEYS.team(range),
    queryFn: () =>
      apiRequest<MetricsTeam>(`/admin/metrics/team?range=${encodeURIComponent(range)}`),
    ...ranged,
  });
}

export interface LivePulse {
  /** Epoch ms of the latest successful live poll (queues or activity), or null. */
  updatedAt: number | null;
  /** The latest live poll failed: the pill shows the last good time as stale. */
  stale: boolean;
}

/** Drives the header live pill: the dot pulses whenever `updatedAt` moves. */
export function useLivePulse(): LivePulse {
  const queues = useQueuesQuery();
  const activity = useActivityQuery();
  const latest = Math.max(queues.dataUpdatedAt, activity.dataUpdatedAt);
  return {
    updatedAt: latest > 0 ? latest : null,
    stale: queues.isError || activity.isError,
  };
}
