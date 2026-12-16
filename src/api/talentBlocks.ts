import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api';
import {
  ADMIN_TALENT_BLOCKS_PAGE_SIZE,
  type AdminTalentBlockList,
} from '@/shared/dto/admin-talent-block';
import type { BlockReason } from '@/shared/taxonomy/block-reasons';

// /v1/admin/talent-blocks — round 4 set 3. Read only: why talents blocked
// producers, newest first, offset-paged like the users list.

export interface TalentBlockFilters {
  reason?: BlockReason;
  /** Talent PROFILE id. */
  talentId?: string;
  /** Producer PROFILE id. */
  producerId?: string;
  page?: number;
}

export const TALENT_BLOCK_QUERY_KEYS = {
  all: ['admin', 'talent-blocks'] as const,
  list: (filters: TalentBlockFilters) => ['admin', 'talent-blocks', 'list', filters] as const,
};

function normalize(filters: TalentBlockFilters): TalentBlockFilters & { page: number } {
  return {
    reason: filters.reason,
    talentId: filters.talentId?.trim() || undefined,
    producerId: filters.producerId?.trim() || undefined,
    page: filters.page ?? 1,
  };
}

/** The API path for one page of the list. */
export function talentBlocksPath(filters: TalentBlockFilters): string {
  const { reason, talentId, producerId, page } = normalize(filters);
  const params = new URLSearchParams();
  if (reason) params.set('reason', reason);
  if (talentId) params.set('talentId', talentId);
  if (producerId) params.set('producerId', producerId);
  params.set('page', String(page));
  params.set('pageSize', String(ADMIN_TALENT_BLOCKS_PAGE_SIZE));
  return `/admin/talent-blocks?${params.toString()}`;
}

export function useAdminTalentBlocksQuery(filters: TalentBlockFilters) {
  const normalized = normalize(filters);
  return useQuery({
    queryKey: TALENT_BLOCK_QUERY_KEYS.list(normalized),
    queryFn: () => apiRequest<AdminTalentBlockList>(talentBlocksPath(normalized)),
    // Keep the current page on screen while the next one loads.
    placeholderData: keepPreviousData,
  });
}
