import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api';
import type {
  AdminVerificationView,
  ApproveVerificationInput,
  RejectVerificationInput,
  VerificationDocumentSide,
  VerificationDocumentView,
  VerificationStatus,
} from '@/shared';

import { DecisionCues, useDecisionFeedback } from './decisionFeedback';

// /v1/admin/verifications — identity/credential review queue. Bare array,
// filtered by status. Documents are NEVER in the list: each read mints a
// short-lived signed URL via /:id/document and is audited server-side.
export const VERIFICATION_QUERY_KEYS = {
  all: ['admin', 'verifications'] as const,
  list: (status?: VerificationStatus) =>
    ['admin', 'verifications', 'list', status ?? 'all'] as const,
};

export function useAdminVerificationsQuery(status?: VerificationStatus) {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  return useQuery({
    queryKey: VERIFICATION_QUERY_KEYS.list(status),
    queryFn: () => apiRequest<AdminVerificationView[]>(`/admin/verifications${qs}`),
  });
}

/** Imperative on purpose: every call is an audited document access. */
export function fetchVerificationDocument(
  id: string,
  side: VerificationDocumentSide,
): Promise<VerificationDocumentView> {
  return apiRequest<VerificationDocumentView>(
    `/admin/verifications/${encodeURIComponent(id)}/document?side=${side}`,
  );
}

function useInvalidateVerifications() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: VERIFICATION_QUERY_KEYS.all });
}

export function useApproveVerificationMutation() {
  const invalidate = useInvalidateVerifications();
  const decided = useDecisionFeedback();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ApproveVerificationInput }) =>
      apiRequest<AdminVerificationView>(`/admin/verifications/${encodeURIComponent(id)}/approve`, {
        method: 'POST',
        body: input,
      }),
    onSuccess: () => {
      decided(DecisionCues.CONFIRM);
      return invalidate();
    },
  });
}

export function useRejectVerificationMutation() {
  const invalidate = useInvalidateVerifications();
  const decided = useDecisionFeedback();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: RejectVerificationInput }) =>
      apiRequest<AdminVerificationView>(`/admin/verifications/${encodeURIComponent(id)}/reject`, {
        method: 'POST',
        body: input,
      }),
    onSuccess: () => {
      decided(DecisionCues.DISMISS);
      return invalidate();
    },
  });
}
