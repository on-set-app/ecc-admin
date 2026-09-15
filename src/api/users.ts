import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api';
import type {
  AdminUserDetail,
  AdminUserList,
  AdminUserSummary,
  ReportSubjectType,
  SuspendUserInput,
  UnsuspendUserInput,
  UserRole,
} from '@/shared';
import { ADMIN_USER_LIST_PAGE_SIZE, ADMIN_USER_SEARCH_MIN_LENGTH } from '@/shared';

// /v1/admin/users — read-only lookup. Detail reads are audited server-side.
export const USER_QUERY_KEYS = {
  all: ['admin', 'users'] as const,
  list: (filters: UserListFilters) => ['admin', 'users', 'list', filters] as const,
  detail: (id: string) => ['admin', 'users', 'detail', id] as const,
  resolve: (type: ReportSubjectType, id: string) =>
    ['admin', 'users', 'resolve', type, id] as const,
};

export interface UserListFilters {
  q?: string;
  role?: UserRole;
  page?: number;
  pageSize?: number;
}

/** True when `q` is empty (list everyone) or long enough to search. */
export function isSearchable(q: string | undefined): boolean {
  const len = q?.trim().length ?? 0;
  return len === 0 || len >= ADMIN_USER_SEARCH_MIN_LENGTH;
}

export function useAdminUsersQuery(filters: UserListFilters) {
  const q = filters.q?.trim() || undefined;
  const normalized: UserListFilters = {
    q,
    role: filters.role,
    page: filters.page ?? 1,
    pageSize: filters.pageSize ?? ADMIN_USER_LIST_PAGE_SIZE,
  };
  const params = new URLSearchParams();
  if (normalized.q) params.set('q', normalized.q);
  if (normalized.role) params.set('role', normalized.role);
  params.set('page', String(normalized.page));
  params.set('pageSize', String(normalized.pageSize));

  return useQuery({
    queryKey: USER_QUERY_KEYS.list(normalized),
    queryFn: () => apiRequest<AdminUserList>(`/admin/users?${params.toString()}`),
    enabled: isSearchable(q),
    // Keep the current page on screen while the next one loads.
    placeholderData: keepPreviousData,
  });
}

export function useAdminUserDetailQuery(id: string) {
  return useQuery({
    queryKey: USER_QUERY_KEYS.detail(id),
    queryFn: () => apiRequest<AdminUserDetail>(`/admin/users/${encodeURIComponent(id)}`),
  });
}

function useInvalidateUser() {
  const queryClient = useQueryClient();
  return (id: string) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.detail(id) }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'users', 'list'] }),
    ]);
}

export function useSuspendUserMutation() {
  const invalidate = useInvalidateUser();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: SuspendUserInput }) =>
      apiRequest<AdminUserSummary>(`/admin/users/${encodeURIComponent(id)}/suspend`, {
        method: 'POST',
        body: input,
      }),
    onSuccess: (_data, { id }) => invalidate(id),
  });
}

export function useUnsuspendUserMutation() {
  const invalidate = useInvalidateUser();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UnsuspendUserInput }) =>
      apiRequest<AdminUserSummary>(`/admin/users/${encodeURIComponent(id)}/unsuspend`, {
        method: 'POST',
        body: input,
      }),
    onSuccess: (_data, { id }) => invalidate(id),
  });
}

/** Decision H: undo a self-delete within the window. 409 once it's not deleted. */
export function restoreUser(id: string): Promise<AdminUserSummary> {
  return apiRequest<AdminUserSummary>(`/admin/users/${encodeURIComponent(id)}/restore`, {
    method: 'POST',
  });
}

export function useRestoreUserMutation() {
  const invalidate = useInvalidateUser();
  return useMutation({
    mutationFn: (id: string) => restoreUser(id),
    onSuccess: (_data, id) => invalidate(id),
  });
}

/** Report subject → the person behind it (404 when the subject is gone). */
export function resolveReportSubject(
  subjectType: ReportSubjectType,
  subjectId: string,
): Promise<AdminUserSummary> {
  const params = new URLSearchParams({ subjectType, subjectId });
  return apiRequest<AdminUserSummary>(`/admin/users/resolve?${params.toString()}`);
}
