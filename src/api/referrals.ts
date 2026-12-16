import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';

import { apiRequest } from '@/lib/api';
import {
  REFERRAL_LIST_PAGE_SIZE,
  type AdminReferralCode,
  type AdminReferralCodeList,
  type AdminReferralRedemptionList,
  type AdminUserReferrals,
  type CreateCampaignCodeInput,
  type ReferralCodeFilters,
  type ReferralSettings,
  REVOKE_MAX_CALLS,
  type RevokeReferralCodeInput,
  type RevokeReferralCodeResult,
  type SeatGrantInput,
  type UpdateReferralCodeInput,
  type UpdateReferralSettingsInput,
} from '@/lib/referrals';

// /v1/admin/referrals — CONTRACT.md §7. Every write is audited server-side.
const BASE = '/admin/referrals';

export const REFERRAL_QUERY_KEYS = {
  all: ['admin', 'referrals'] as const,
  settings: ['admin', 'referrals', 'settings'] as const,
  codes: ['admin', 'referrals', 'codes'] as const,
  codeList: (filters: ReferralCodeFilters) =>
    ['admin', 'referrals', 'codes', 'list', filters] as const,
  code: (id: string) => ['admin', 'referrals', 'codes', 'one', id] as const,
  redemptions: (id: string) => ['admin', 'referrals', 'codes', 'redemptions', id] as const,
  user: (userId: string) => ['admin', 'referrals', 'users', userId] as const,
};

const enc = encodeURIComponent;

// --- Plain requests (tested directly) -----------------------------------------

export function codesQueryString(
  filters: ReferralCodeFilters,
  cursor?: string | null,
  limit: number = REFERRAL_LIST_PAGE_SIZE,
): string {
  const params = new URLSearchParams();
  if (filters.kind) params.set('kind', filters.kind);
  if (filters.status) params.set('status', filters.status);
  const q = filters.q?.trim();
  if (q) params.set('q', q);
  if (cursor) params.set('cursor', cursor);
  params.set('limit', String(limit));
  return params.toString();
}

export function fetchReferralCodes(
  filters: ReferralCodeFilters,
  cursor?: string | null,
  limit?: number,
): Promise<AdminReferralCodeList> {
  return apiRequest<AdminReferralCodeList>(
    `${BASE}/codes?${codesQueryString(filters, cursor, limit)}`,
  );
}

export function fetchReferralCode(id: string): Promise<AdminReferralCode> {
  return apiRequest<AdminReferralCode>(`${BASE}/codes/${enc(id)}`);
}

export function fetchRedemptions(
  codeId: string,
  cursor?: string | null,
): Promise<AdminReferralRedemptionList> {
  const qs = cursor ? `?cursor=${enc(cursor)}` : '';
  return apiRequest<AdminReferralRedemptionList>(`${BASE}/codes/${enc(codeId)}/redemptions${qs}`);
}

export function createCampaignCode(input: CreateCampaignCodeInput): Promise<AdminReferralCode> {
  return apiRequest<AdminReferralCode>(`${BASE}/codes`, { method: 'POST', body: input });
}

export function updateReferralCode(
  id: string,
  input: UpdateReferralCodeInput,
): Promise<AdminReferralCode> {
  return apiRequest<AdminReferralCode>(`${BASE}/codes/${enc(id)}`, {
    method: 'PATCH',
    body: input,
  });
}

export function revokeReferralCode(
  id: string,
  input: RevokeReferralCodeInput,
): Promise<RevokeReferralCodeResult> {
  return apiRequest<RevokeReferralCodeResult>(`${BASE}/codes/${enc(id)}/revoke`, {
    method: 'POST',
    body: input,
  });
}

/**
 * Revokes the code and, when asked, keeps calling revoke until every user who joined
 * through it is suspended (or the safety cap is hit). `suspended` is the total.
 */
export async function revokeReferralCodeFully(
  id: string,
  input: RevokeReferralCodeInput,
): Promise<RevokeReferralCodeResult> {
  let result = await revokeReferralCode(id, input);
  let suspended = result.suspended;
  for (
    let calls = 1;
    input.suspendUsers && result.remaining > 0 && calls < REVOKE_MAX_CALLS;
    calls++
  ) {
    result = await revokeReferralCode(id, input);
    suspended += result.suspended;
  }
  return { ...result, suspended };
}

export function grantSeats(input: SeatGrantInput): Promise<unknown> {
  return apiRequest<unknown>(`${BASE}/seat-grants`, { method: 'POST', body: input });
}

/** A row already in a cached list page, so opening a code from the table is instant. */
function cachedCode(client: QueryClient, id: string): AdminReferralCode | undefined {
  for (const [, data] of client.getQueriesData<InfiniteData<AdminReferralCodeList>>({
    queryKey: [...REFERRAL_QUERY_KEYS.codes, 'list'],
  })) {
    const found = data?.pages.flatMap((p) => p.items).find((c) => c.id === id);
    if (found) return found;
  }
  return undefined;
}

// --- Hooks --------------------------------------------------------------------

export function useReferralSettingsQuery() {
  return useQuery({
    queryKey: REFERRAL_QUERY_KEYS.settings,
    queryFn: () => apiRequest<ReferralSettings>(`${BASE}/settings`),
  });
}

export function useUpdateReferralSettingsMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateReferralSettingsInput) =>
      apiRequest<ReferralSettings>(`${BASE}/settings`, { method: 'PUT', body: input }),
    onSuccess: (settings) => client.setQueryData(REFERRAL_QUERY_KEYS.settings, settings),
  });
}

export function useReferralCodesQuery(filters: ReferralCodeFilters) {
  const normalized: ReferralCodeFilters = {
    kind: filters.kind,
    status: filters.status,
    q: filters.q?.trim() || undefined,
  };
  return useInfiniteQuery({
    queryKey: REFERRAL_QUERY_KEYS.codeList(normalized),
    queryFn: ({ pageParam }) => fetchReferralCodes(normalized, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useReferralCodeQuery(id: string) {
  const client = useQueryClient();
  return useQuery({
    queryKey: REFERRAL_QUERY_KEYS.code(id),
    queryFn: () => fetchReferralCode(id),
    initialData: () => cachedCode(client, id),
    // Cached rows are a starting point; the page still refreshes them.
    initialDataUpdatedAt: 0,
  });
}

export function useRedemptionsQuery(codeId: string) {
  return useInfiniteQuery({
    queryKey: REFERRAL_QUERY_KEYS.redemptions(codeId),
    queryFn: ({ pageParam }) => fetchRedemptions(codeId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useUserReferralsQuery(userId: string, enabled = true) {
  return useQuery({
    queryKey: REFERRAL_QUERY_KEYS.user(userId),
    queryFn: () => apiRequest<AdminUserReferrals>(`${BASE}/users/${enc(userId)}`),
    enabled,
  });
}

/** A code changed: put the server's row in place and refresh what counts it. */
function useCodeChanged() {
  const client = useQueryClient();
  return (code: AdminReferralCode) => {
    client.setQueryData(REFERRAL_QUERY_KEYS.code(code.id), code);
    return Promise.all([
      client.invalidateQueries({ queryKey: [...REFERRAL_QUERY_KEYS.codes, 'list'] }),
      client.invalidateQueries({ queryKey: ['admin', 'referrals', 'users'] }),
    ]);
  };
}

export function useCreateCampaignCodeMutation() {
  const changed = useCodeChanged();
  return useMutation({
    mutationFn: (input: CreateCampaignCodeInput) => createCampaignCode(input),
    onSuccess: (code) => changed(code),
  });
}

export function useUpdateReferralCodeMutation() {
  const changed = useCodeChanged();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateReferralCodeInput }) =>
      updateReferralCode(id, input),
    onSuccess: (code) => changed(code),
  });
}

export function useRevokeReferralCodeMutation() {
  const changed = useCodeChanged();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: RevokeReferralCodeInput }) =>
      revokeReferralCodeFully(id, input),
    onSuccess: (result, { id, input }) =>
      Promise.all([
        changed(result.code),
        client.invalidateQueries({ queryKey: REFERRAL_QUERY_KEYS.redemptions(id) }),
        // Suspensions show on the users' own pages and in the users list.
        input.suspendUsers
          ? client.invalidateQueries({ queryKey: ['admin', 'users'] })
          : Promise.resolve(),
      ]),
  });
}

export function useGrantSeatsMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: SeatGrantInput) => grantSeats(input),
    onSuccess: () => client.invalidateQueries({ queryKey: REFERRAL_QUERY_KEYS.all }),
  });
}
