import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api';
import {
  ADMIN_BOOKING_ATTENTION_PAGE_SIZE,
  type BookingAttentionList,
  type BookingAttentionRow,
  type BookingAttentionState,
  type ResolveBookingAttentionInput,
} from '@/shared';

import { DecisionCues, useDecisionFeedback } from './decisionFeedback';

// /v1/admin/booking-attention — ACCEPTED bookings a deleted account left
// behind. Open rows oldest first; resolving is once-only (409 after).
export const BOOKING_ATTENTION_QUERY_KEYS = {
  all: ['admin', 'booking-attention'] as const,
  list: (state: BookingAttentionState, page: number) =>
    ['admin', 'booking-attention', 'list', state, page] as const,
};

export function useBookingAttentionQuery(state: BookingAttentionState, page: number) {
  const params = new URLSearchParams({
    state,
    page: String(page),
    pageSize: String(ADMIN_BOOKING_ATTENTION_PAGE_SIZE),
  });
  return useQuery({
    queryKey: BOOKING_ATTENTION_QUERY_KEYS.list(state, page),
    queryFn: () => apiRequest<BookingAttentionList>(`/admin/booking-attention?${params}`),
    placeholderData: keepPreviousData,
  });
}

export function useResolveBookingAttentionMutation() {
  const queryClient = useQueryClient();
  const decided = useDecisionFeedback();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ResolveBookingAttentionInput }) =>
      apiRequest<BookingAttentionRow>(
        `/admin/booking-attention/${encodeURIComponent(id)}/resolve`,
        {
          method: 'POST',
          body: input,
        },
      ),
    onSuccess: () => decided(DecisionCues.DISMISS),
    onSettled: () => queryClient.invalidateQueries({ queryKey: BOOKING_ATTENTION_QUERY_KEYS.all }),
  });
}
