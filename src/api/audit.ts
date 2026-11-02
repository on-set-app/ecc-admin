import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api';
import { ADMIN_AUDIT_PAGE_SIZE, type AdminAuditFacets, type AdminAuditList } from '@/shared';

// /v1/admin/audit — read-only trail of admin actions, newest first.
export interface AuditFilters {
  actorId?: string;
  action?: string;
  subjectType?: string;
  subjectId?: string;
  page?: number;
}

export const AUDIT_QUERY_KEYS = {
  list: (filters: AuditFilters) => ['admin', 'audit', 'list', filters] as const,
  facets: ['admin', 'audit', 'facets'] as const,
};

export function useAuditQuery(filters: AuditFilters) {
  const params = new URLSearchParams();
  for (const key of ['actorId', 'action', 'subjectType', 'subjectId'] as const) {
    const value = filters[key];
    if (value) params.set(key, value);
  }
  params.set('page', String(filters.page ?? 1));
  params.set('pageSize', String(ADMIN_AUDIT_PAGE_SIZE));
  return useQuery({
    queryKey: AUDIT_QUERY_KEYS.list(filters),
    queryFn: () => apiRequest<AdminAuditList>(`/admin/audit?${params.toString()}`),
    placeholderData: keepPreviousData,
  });
}

export function useAuditFacetsQuery() {
  return useQuery({
    queryKey: AUDIT_QUERY_KEYS.facets,
    queryFn: () => apiRequest<AdminAuditFacets>('/admin/audit/facets'),
    staleTime: 5 * 60_000,
  });
}
