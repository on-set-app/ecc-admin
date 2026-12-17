import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api';
import type {
  AdminReportListResult,
  AdminReportView,
  ReportPriority,
  ReportSource,
  ReportStatus,
  ReportView,
  ResolveReportInput,
} from '@/shared';

import { DecisionCues, useDecisionFeedback } from './decisionFeedback';

// /v1/admin/reports — the only cursor-paginated admin list ({ items, nextCursor }).
// Server orders URGENT first, oldest first within a bucket.
export const REPORT_PAGE_SIZE = 50;

export interface ReportFilters {
  status?: ReportStatus;
  priority?: ReportPriority;
  /** Round 4 set 3: only DIRECT or only BLOCK reports; absent = both. */
  source?: ReportSource;
}

export const REPORT_QUERY_KEYS = {
  all: ['admin', 'reports'] as const,
  list: (filters: ReportFilters) =>
    [
      'admin',
      'reports',
      'list',
      filters.status ?? 'all',
      filters.priority ?? 'all',
      filters.source ?? 'all',
    ] as const,
  one: (id: string) => ['admin', 'reports', 'one', id] as const,
};

function buildQuery(filters: ReportFilters, cursor?: string): string {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.priority) params.set('priority', filters.priority);
  if (filters.source) params.set('source', filters.source);
  if (cursor) params.set('cursor', cursor);
  params.set('limit', String(REPORT_PAGE_SIZE));
  return `?${params.toString()}`;
}

export function useAdminReportsQuery(filters: ReportFilters) {
  return useInfiniteQuery({
    queryKey: REPORT_QUERY_KEYS.list(filters),
    queryFn: ({ pageParam }) =>
      apiRequest<AdminReportListResult>(`/admin/reports${buildQuery(filters, pageParam)}`),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/**
 * One report in the queue's row shape, whatever its status
 * (GET /v1/admin/reports/:id; 404 when there is none). For a link to a
 * report; disabled while `id` is null. Under REPORT_QUERY_KEYS.all, so a
 * review or a decision refreshes it with the queue.
 */
export function useAdminReportQuery(id: string | null) {
  return useQuery({
    queryKey: REPORT_QUERY_KEYS.one(id ?? ''),
    queryFn: () => apiRequest<AdminReportView>(`/admin/reports/${encodeURIComponent(id ?? '')}`),
    enabled: id !== null,
  });
}

function useInvalidateReports() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: REPORT_QUERY_KEYS.all });
}

/** OPEN → REVIEWING. Idempotent server-side. */
export function useReviewReportMutation() {
  const invalidate = useInvalidateReports();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<ReportView>(`/admin/reports/${encodeURIComponent(id)}/review`, {
        method: 'POST',
      }),
    onSuccess: () => invalidate(),
  });
}

export function useResolveReportMutation() {
  const invalidate = useInvalidateReports();
  const decided = useDecisionFeedback();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ResolveReportInput }) =>
      apiRequest<ReportView>(`/admin/reports/${encodeURIComponent(id)}/resolve`, {
        method: 'POST',
        body: input,
      }),
    onSuccess: () => {
      decided(DecisionCues.DISMISS);
      return invalidate();
    },
  });
}
