import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';

import { ApiError, apiRequest, type RequestOptions } from '@/lib/api';
import { ErrorCodes, type ProducerAccountGroup } from '@/shared';
import type {
  CreateProducerAccountTypeInput,
  ProducerAccountTypeTaxonomyView,
  ProducerAccountTypeUsageResponse,
  UpdateProducerAccountTypeInput,
} from '@/shared/taxonomy/producer-account-types';

// =============================================================================
// /v1/admin/producer-account-types/** — the admin-managed producer account
// types (round 4 set 3), on the skills taxonomy's mechanism. Every write
// answers with the full, fresh list (archived types included) and a bumped
// `revision`, so a successful change replaces the cached copy. The admin
// routes send no ETag; the body's revision is what orders two copies.
// =============================================================================

const BASE = '/admin/producer-account-types';
const enc = encodeURIComponent;

export const PRODUCER_ACCOUNT_TYPE_PATHS = {
  root: BASE,
  usage: `${BASE}/usage`,
  types: `${BASE}/types`,
  type: (typeId: string) => `${BASE}/types/${enc(typeId)}`,
  typesOrder: (group: ProducerAccountGroup) => `${BASE}/groups/${enc(group)}/types-order`,
} as const;

export const PRODUCER_ACCOUNT_TYPE_QUERY_KEYS = {
  all: ['admin', 'producer-account-types'] as const,
  list: ['admin', 'producer-account-types', 'list'] as const,
  usage: ['admin', 'producer-account-types', 'usage'] as const,
};

/** One admin write. `kind` names the endpoint; the rest is its path ids and body. */
export type AccountTypeChange =
  | { kind: 'create'; input: CreateProducerAccountTypeInput }
  | { kind: 'update'; typeId: string; input: UpdateProducerAccountTypeInput }
  | { kind: 'reorder'; group: ProducerAccountGroup; ids: string[] };

function endpoint(change: AccountTypeChange): { path: string; options: RequestOptions } {
  const P = PRODUCER_ACCOUNT_TYPE_PATHS;
  switch (change.kind) {
    case 'create':
      return { path: P.types, options: { method: 'POST', body: change.input } };
    case 'update':
      return { path: P.type(change.typeId), options: { method: 'PATCH', body: change.input } };
    case 'reorder':
      return {
        path: P.typesOrder(change.group),
        options: { method: 'PUT', body: { ids: change.ids } },
      };
  }
}

export function requestAccountTypeChange(
  change: AccountTypeChange,
): Promise<ProducerAccountTypeTaxonomyView> {
  const { path, options } = endpoint(change);
  return apiRequest<ProducerAccountTypeTaxonomyView>(path, options);
}

/** Our copy is behind the server: someone else changed the list meanwhile. */
export function isStaleAccountTypesError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.code === ErrorCodes.PRODUCER_ACCOUNT_TYPE_STALE_ORDER ||
      error.code === ErrorCodes.NOT_FOUND)
  );
}

/** Keeps the newer of two copies, so a slow response never rolls the list back. */
export function newerAccountTypes(
  current: ProducerAccountTypeTaxonomyView | undefined,
  incoming: ProducerAccountTypeTaxonomyView,
): ProducerAccountTypeTaxonomyView {
  return current && current.revision > incoming.revision ? current : incoming;
}

const accountTypesQuery = () =>
  queryOptions({
    queryKey: PRODUCER_ACCOUNT_TYPE_QUERY_KEYS.list,
    queryFn: () => apiRequest<ProducerAccountTypeTaxonomyView>(PRODUCER_ACCOUNT_TYPE_PATHS.root),
    structuralSharing: (current, incoming) =>
      newerAccountTypes(
        current as ProducerAccountTypeTaxonomyView | undefined,
        incoming as ProducerAccountTypeTaxonomyView,
      ),
  });

/** The whole list; also what labels a producer's stored accountTypeKey elsewhere. */
export function useProducerAccountTypesQuery() {
  return useQuery(accountTypesQuery());
}

/**
 * Fetches the list now and answers with the copy it leaves in the cache, for
 * an error that names a type (a 409 duplicate's existingTypeId) which the
 * cached copy may not know yet or may show in an old state. Rejects when the
 * reload fails, so a caller never mistakes the old copy for a fresh one.
 */
export async function reloadProducerAccountTypes(
  queryClient: QueryClient,
): Promise<ProducerAccountTypeTaxonomyView | undefined> {
  const { queryKey } = accountTypesQuery();
  await queryClient.invalidateQueries({ queryKey, exact: true, refetchType: 'none' });
  await queryClient.fetchQuery({ ...accountTypesQuery(), staleTime: 0 });
  return queryClient.getQueryData(queryKey);
}

export function useProducerAccountTypeUsageQuery() {
  return useQuery({
    queryKey: PRODUCER_ACCOUNT_TYPE_QUERY_KEYS.usage,
    queryFn: () => apiRequest<ProducerAccountTypeUsageResponse>(PRODUCER_ACCOUNT_TYPE_PATHS.usage),
    // Producers sign up and edit their profiles while this tab sits open.
    refetchOnWindowFocus: 'always',
  });
}

export function useProducerAccountTypeMutation() {
  const queryClient = useQueryClient();
  const { list, usage } = PRODUCER_ACCOUNT_TYPE_QUERY_KEYS;
  return useMutation({
    mutationFn: requestAccountTypeChange,
    // A list read still in flight predates this write; drop it rather than
    // let it race the write's own (newer) response.
    onMutate: () => queryClient.cancelQueries({ queryKey: list }),
    onSuccess: (view) => {
      queryClient.setQueryData<ProducerAccountTypeTaxonomyView>(list, (current) =>
        newerAccountTypes(current, view),
      );
    },
    onError: (error) => {
      if (isStaleAccountTypesError(error)) return queryClient.invalidateQueries({ queryKey: list });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: usage }),
  });
}
