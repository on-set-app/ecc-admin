import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api';
import type {
  AdminProjectReviewView,
  ProjectStatus,
  ProjectView,
  RejectProjectInput,
} from '@/shared';

// /v1/admin/projects — the review queue. The list is a bare ProjectView[]
// (no pagination yet — see plan M3); default the UI to PENDING_REVIEW.
export const PROJECT_QUERY_KEYS = {
  all: ['admin', 'projects'] as const,
  list: (status?: ProjectStatus) => ['admin', 'projects', 'list', status ?? 'all'] as const,
  review: (id: string) => ['admin', 'projects', 'review', id] as const,
};

export function useAdminProjectsQuery(status?: ProjectStatus) {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  return useQuery({
    queryKey: PROJECT_QUERY_KEYS.list(status),
    queryFn: () => apiRequest<ProjectView[]>(`/admin/projects${qs}`),
  });
}

export function useAdminProjectReviewQuery(id: string) {
  return useQuery({
    queryKey: PROJECT_QUERY_KEYS.review(id),
    queryFn: () => apiRequest<AdminProjectReviewView>(`/admin/projects/${encodeURIComponent(id)}`),
  });
}

/** After a decision the queue and this project's review are both stale. */
function useInvalidateProject() {
  const queryClient = useQueryClient();
  return (id: string) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.all }),
      queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.review(id) }),
    ]);
}

export function useApproveProjectMutation() {
  const invalidate = useInvalidateProject();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<ProjectView>(`/admin/projects/${encodeURIComponent(id)}/approve`, {
        method: 'POST',
      }),
    onSuccess: (_data, id) => invalidate(id),
  });
}

export function useRejectProjectMutation() {
  const invalidate = useInvalidateProject();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: RejectProjectInput }) =>
      apiRequest<ProjectView>(`/admin/projects/${encodeURIComponent(id)}/reject`, {
        method: 'POST',
        body: input,
      }),
    onSuccess: (_data, { id }) => invalidate(id),
  });
}
