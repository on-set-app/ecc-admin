import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api';
import type {
  AdminSupportRequestListResult,
  AdminSupportRequestView,
  ResolveSupportRequestInput,
  SupportRequestStatus,
} from '@/shared';

import { DecisionCues, useDecisionFeedback } from './decisionFeedback';

// /v1/admin/support-requests (UX phase B8): "Contact support" messages from
// the app. Cursor-paginated ({ items, nextCursor }), oldest first: the order
// to work them in. Not a report against anyone, so not in the reports queue.
export const SUPPORT_REQUEST_PAGE_SIZE = 50;

export const SUPPORT_REQUEST_QUERY_KEYS = {
  all: ['admin', 'support-requests'] as const,
  list: (status: SupportRequestStatus) => ['admin', 'support-requests', 'list', status] as const,
  one: (id: string) => ['admin', 'support-requests', 'one', id] as const,
};

export function supportRequestsPath(status: SupportRequestStatus, cursor?: string): string {
  const params = new URLSearchParams({ status });
  if (cursor) params.set('cursor', cursor);
  params.set('limit', String(SUPPORT_REQUEST_PAGE_SIZE));
  return `/admin/support-requests?${params}`;
}

export function useSupportRequestsQuery(status: SupportRequestStatus) {
  return useInfiniteQuery({
    queryKey: SUPPORT_REQUEST_QUERY_KEYS.list(status),
    queryFn: ({ pageParam }) =>
      apiRequest<AdminSupportRequestListResult>(supportRequestsPath(status, pageParam)),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/**
 * One request, whatever its status (404 when there is none, or once the
 * requester's account is deleted). For a link to a request; disabled while
 * `id` is null.
 */
export function useSupportRequestQuery(id: string | null) {
  return useQuery({
    queryKey: SUPPORT_REQUEST_QUERY_KEYS.one(id ?? ''),
    queryFn: () =>
      apiRequest<AdminSupportRequestView>(
        `/admin/support-requests/${encodeURIComponent(id ?? '')}`,
      ),
    enabled: id !== null,
  });
}

/**
 * OPEN → RESOLVED, with an optional internal note (at most 500 characters).
 * Idempotent server-side: a repeat answers the request as the first call
 * left it. Refreshes the inbox and the Control Room's open count.
 */
export function useResolveSupportRequestMutation() {
  const queryClient = useQueryClient();
  const decided = useDecisionFeedback();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ResolveSupportRequestInput }) =>
      apiRequest<AdminSupportRequestView>(
        `/admin/support-requests/${encodeURIComponent(id)}/resolve`,
        { method: 'POST', body: input },
      ),
    onSuccess: () => decided(DecisionCues.DISMISS),
    onSettled: () => queryClient.invalidateQueries({ queryKey: SUPPORT_REQUEST_QUERY_KEYS.all }),
  });
}
