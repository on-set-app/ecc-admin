import {
  queryOptions,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';

import { ApiError, apiRequest, type RequestOptions } from '@/lib/api';
import { ErrorCodes } from '@/shared';
import type {
  CreateProjectTypeGroupInput,
  CreateProjectTypeInput,
  ProjectTypeTaxonomyView,
  ProjectTypeUsageResponse,
  UpdateProjectTypeGroupInput,
  UpdateProjectTypeInput,
} from '@/shared/taxonomy/project-types';

// =============================================================================
// /v1/admin/project-types/** — the admin-managed project types (round 4
// set 3), on the skills taxonomy's mechanism. Every write answers with the
// full, fresh list (archived groups and types included) and a bumped
// `revision`, so a successful change replaces the cached copy. The admin
// routes send no ETag; the body's revision is what orders two copies.
// =============================================================================

const BASE = '/admin/project-types';
const enc = encodeURIComponent;

export const PROJECT_TYPE_PATHS = {
  root: BASE,
  usage: `${BASE}/usage`,
  groups: `${BASE}/groups`,
  groupsOrder: `${BASE}/groups-order`,
  group: (groupId: string) => `${BASE}/groups/${enc(groupId)}`,
  groupTypes: (groupId: string) => `${BASE}/groups/${enc(groupId)}/types`,
  typesOrder: (groupId: string) => `${BASE}/groups/${enc(groupId)}/types-order`,
  type: (typeId: string) => `${BASE}/types/${enc(typeId)}`,
} as const;

export const PROJECT_TYPE_QUERY_KEYS = {
  all: ['admin', 'project-types'] as const,
  list: ['admin', 'project-types', 'list'] as const,
  usage: ['admin', 'project-types', 'usage'] as const,
};

/** Every project type write carries this key, whichever card or form sent it. */
export const PROJECT_TYPE_MUTATION_KEY = ['admin', 'project-types', 'write'] as const;

/** One admin write. `kind` names the endpoint; the rest is its path ids and body. */
export type ProjectTypeChange =
  | { kind: 'createGroup'; input: CreateProjectTypeGroupInput }
  | { kind: 'updateGroup'; groupId: string; input: UpdateProjectTypeGroupInput }
  | { kind: 'reorderGroups'; ids: string[] }
  | { kind: 'createType'; groupId: string; input: CreateProjectTypeInput }
  | { kind: 'updateType'; typeId: string; input: UpdateProjectTypeInput }
  | { kind: 'reorderTypes'; groupId: string; ids: string[] };

function endpoint(change: ProjectTypeChange): { path: string; options: RequestOptions } {
  const P = PROJECT_TYPE_PATHS;
  switch (change.kind) {
    case 'createGroup':
      return { path: P.groups, options: { method: 'POST', body: change.input } };
    case 'updateGroup':
      return { path: P.group(change.groupId), options: { method: 'PATCH', body: change.input } };
    case 'reorderGroups':
      return { path: P.groupsOrder, options: { method: 'PUT', body: { ids: change.ids } } };
    case 'createType':
      return {
        path: P.groupTypes(change.groupId),
        options: { method: 'POST', body: change.input },
      };
    case 'updateType':
      return { path: P.type(change.typeId), options: { method: 'PATCH', body: change.input } };
    case 'reorderTypes':
      return {
        path: P.typesOrder(change.groupId),
        options: { method: 'PUT', body: { ids: change.ids } },
      };
  }
}

export function requestProjectTypeChange(
  change: ProjectTypeChange,
): Promise<ProjectTypeTaxonomyView> {
  const { path, options } = endpoint(change);
  return apiRequest<ProjectTypeTaxonomyView>(path, options);
}

/** Our copy is behind the server: someone else changed the list meanwhile. */
export function isStaleProjectTypesError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.code === ErrorCodes.PROJECT_TYPE_STALE_ORDER || error.code === ErrorCodes.NOT_FOUND)
  );
}

/** Keeps the newer of two copies, so a slow response never rolls the list back. */
export function newerProjectTypes(
  current: ProjectTypeTaxonomyView | undefined,
  incoming: ProjectTypeTaxonomyView,
): ProjectTypeTaxonomyView {
  return current && current.revision > incoming.revision ? current : incoming;
}

const projectTypesQuery = () =>
  queryOptions({
    queryKey: PROJECT_TYPE_QUERY_KEYS.list,
    queryFn: () => apiRequest<ProjectTypeTaxonomyView>(PROJECT_TYPE_PATHS.root),
    structuralSharing: (current, incoming) =>
      newerProjectTypes(
        current as ProjectTypeTaxonomyView | undefined,
        incoming as ProjectTypeTaxonomyView,
      ),
  });

/** The whole list; also what labels a project's stored typeKey elsewhere. */
export function useProjectTypesQuery() {
  return useQuery(projectTypesQuery());
}

/**
 * Fetches the list now and answers with the copy it leaves in the cache, for
 * an error that names a node (a 409 duplicate's existingTypeId or
 * existingGroupId) which the cached copy may not know yet or may show in an
 * old state. Rejects when the reload fails, so a caller never mistakes the
 * old copy for a fresh one.
 */
export async function reloadProjectTypes(
  queryClient: QueryClient,
): Promise<ProjectTypeTaxonomyView | undefined> {
  const { queryKey } = projectTypesQuery();
  await queryClient.invalidateQueries({ queryKey, exact: true, refetchType: 'none' });
  await queryClient.fetchQuery({ ...projectTypesQuery(), staleTime: 0 });
  return queryClient.getQueryData(queryKey);
}

export function useProjectTypeUsageQuery() {
  return useQuery({
    queryKey: PROJECT_TYPE_QUERY_KEYS.usage,
    queryFn: () => apiRequest<ProjectTypeUsageResponse>(PROJECT_TYPE_PATHS.usage),
    // Producers post projects and talent save searches while this tab sits open.
    refetchOnWindowFocus: 'always',
  });
}

/**
 * True while any project type write is in flight. A reorder names the whole
 * new order, and the server checks only which ids it holds, not the order
 * they had: a move built from a copy that a pending write is about to
 * replace would land and silently undo that write. Moves wait for this.
 */
export function useProjectTypeWriteInFlight(): boolean {
  return useIsMutating({ mutationKey: PROJECT_TYPE_MUTATION_KEY }) > 0;
}

export function useProjectTypeMutation() {
  const queryClient = useQueryClient();
  const { list, usage } = PROJECT_TYPE_QUERY_KEYS;
  return useMutation({
    mutationKey: PROJECT_TYPE_MUTATION_KEY,
    mutationFn: requestProjectTypeChange,
    // A list read still in flight predates this write; drop it rather than
    // let it race the write's own (newer) response.
    onMutate: () => queryClient.cancelQueries({ queryKey: list }),
    onSuccess: (view) => {
      queryClient.setQueryData<ProjectTypeTaxonomyView>(list, (current) =>
        newerProjectTypes(current, view),
      );
    },
    onError: (error) => {
      if (isStaleProjectTypesError(error)) return queryClient.invalidateQueries({ queryKey: list });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: usage }),
  });
}
