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
  type RevokeReferralCodeInput,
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
): Promise<AdminReferralCode> {
  return apiRequest<AdminReferralCode>(`${BASE}/codes/${enc(id)}/revoke`, {
    method: 'POST',
    body: input,
  });
}

export function grantSeats(input: SeatGrantInput): Promise<unknown> {
  return apiRequest<unknown>(`${BASE}/seat-grants`, { method: 'POST', body: input });
}

/** How far the code page will page through campaign codes to find one by id. */
const FIND_SCAN_PAGES = 10;
const FIND_SCAN_LIMIT = 100;

/**
 * The contract has no GET /codes/:id. A code page finds its row by searching
 * for the code (the `?code=` hint every in-app link carries); without a hint
 * it pages through campaign codes, which an admin creates by hand and so are
 * few. Personal codes are reached from their owner's page, which links with
 * the hint. Resolves null when the row cannot be found.
 */
export async function findReferralCode(
  id: string,
  hint?: string | null,
): Promise<AdminReferralCode | null> {
  if (hint) {
    const { items } = await fetchReferralCodes({ q: hint }, null, FIND_SCAN_LIMIT);
    const found = items.find((c) => c.id === id);
    if (found) return found;
  }
  let cursor: string | null = null;
  for (let page = 0; page < FIND_SCAN_PAGES; page += 1) {
    const list: AdminReferralCodeList = await fetchReferralCodes(
      { kind: 'CAMPAIGN' },
      cursor,
      FIND_SCAN_LIMIT,
    );
    const found = list.items.find((c) => c.id === id);
    if (found) return found;
    if (!list.nextCursor) return null;
    cursor = list.nextCursor;
  }
  return null;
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

export function useReferralCodeQuery(id: string, hint?: string | null) {
  const client = useQueryClient();
  return useQuery({
    queryKey: REFERRAL_QUERY_KEYS.code(id),
    queryFn: async () => (await findReferralCode(id, hint)) ?? cachedCode(client, id) ?? null,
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
      revokeReferralCode(id, input),
    onSuccess: (code, { id, input }) =>
      Promise.all([
        changed(code),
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
