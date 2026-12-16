import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api';
import type {
  AdminProjectListItem,
  AdminProjectReviewView,
  HiddenFilter,
  ProjectStatus,
  ProjectView,
  RejectProjectInput,
} from '@/shared';

import { DecisionCues, useDecisionFeedback } from './decisionFeedback';

// /v1/admin/projects — the review queue, oldest first. The list is a bare
// array (no pagination yet — see plan M3); default the UI to PENDING_REVIEW.
export interface ProjectListFilters {
  status?: ProjectStatus;
  hidden?: HiddenFilter;
}

export const PROJECT_QUERY_KEYS = {
  all: ['admin', 'projects'] as const,
  list: (filters: ProjectListFilters) =>
    ['admin', 'projects', 'list', filters.status ?? 'all', filters.hidden ?? 'any'] as const,
  /** Every project's review view (prefix of `review`). */
  reviews: ['admin', 'projects', 'review'] as const,
  review: (id: string) => ['admin', 'projects', 'review', id] as const,
};

export function useAdminProjectsQuery(filters: ProjectListFilters) {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.hidden) params.set('hidden', filters.hidden);
  const qs = params.toString() ? `?${params.toString()}` : '';
  return useQuery({
    queryKey: PROJECT_QUERY_KEYS.list(filters),
    queryFn: () => apiRequest<AdminProjectListItem[]>(`/admin/projects${qs}`),
  });
}

export function useAdminProjectReviewQuery(id: string) {
  return useQuery({
    queryKey: PROJECT_QUERY_KEYS.review(id),
    queryFn: () => apiRequest<AdminProjectReviewView>(`/admin/projects/${encodeURIComponent(id)}`),
  });
}

/** After a decision the queue and this project's review are both stale. */
export function useInvalidateProject() {
  const queryClient = useQueryClient();
  return (id: string) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.all }),
      queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.review(id) }),
    ]);
}

export function useApproveProjectMutation() {
  const invalidate = useInvalidateProject();
  const decided = useDecisionFeedback();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<ProjectView>(`/admin/projects/${encodeURIComponent(id)}/approve`, {
        method: 'POST',
      }),
    onSuccess: (_data, id) => {
      decided(DecisionCues.CONFIRM);
      return invalidate(id);
    },
  });
}

export function useRejectProjectMutation() {
  const invalidate = useInvalidateProject();
  const decided = useDecisionFeedback();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: RejectProjectInput }) =>
      apiRequest<ProjectView>(`/admin/projects/${encodeURIComponent(id)}/reject`, {
        method: 'POST',
        body: input,
      }),
    onSuccess: (_data, { id }) => {
      decided(DecisionCues.DISMISS);
      return invalidate(id);
    },
  });
}
