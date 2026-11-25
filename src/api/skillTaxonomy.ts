import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ApiError, apiRequest, type RequestOptions } from '@/lib/api';
import { ErrorCodes } from '@/shared';
import type {
  CreateSkillGroupInput,
  CreateSkillInput,
  CreateSkillSectionInput,
  SkillTaxonomyView,
  SkillUsageResponse,
  UpdateSkillGroupInput,
  UpdateSkillInput,
  UpdateSkillSectionInput,
} from '@/shared/taxonomy/skill-taxonomy';

// =============================================================================
// /v1/admin/skill-taxonomy/** — the admin-managed skills taxonomy (round 3).
// Every write answers with the full, fresh taxonomy (archived nodes included),
// so a successful change simply replaces the cached copy. Writes are audited
// server-side.
// =============================================================================

const BASE = '/admin/skill-taxonomy';
const enc = encodeURIComponent;

export const SKILL_TAXONOMY_PATHS = {
  root: BASE,
  usage: `${BASE}/usage`,
  groups: `${BASE}/groups`,
  groupsOrder: `${BASE}/groups-order`,
  group: (groupId: string) => `${BASE}/groups/${enc(groupId)}`,
  groupSections: (groupId: string) => `${BASE}/groups/${enc(groupId)}/sections`,
  sectionsOrder: (groupId: string) => `${BASE}/groups/${enc(groupId)}/sections-order`,
  section: (sectionId: string) => `${BASE}/sections/${enc(sectionId)}`,
  sectionSkills: (sectionId: string) => `${BASE}/sections/${enc(sectionId)}/skills`,
  skillsOrder: (sectionId: string) => `${BASE}/sections/${enc(sectionId)}/skills-order`,
  skill: (skillId: string) => `${BASE}/skills/${enc(skillId)}`,
} as const;

export const SKILL_TAXONOMY_QUERY_KEYS = {
  all: ['admin', 'skill-taxonomy'] as const,
  tree: ['admin', 'skill-taxonomy', 'tree'] as const,
  usage: ['admin', 'skill-taxonomy', 'usage'] as const,
};

/** One admin write. `kind` names the endpoint; the rest is its path ids and body. */
export type TaxonomyChange =
  | { kind: 'createGroup'; input: CreateSkillGroupInput }
  | { kind: 'updateGroup'; groupId: string; input: UpdateSkillGroupInput }
  | { kind: 'deleteGroup'; groupId: string }
  | { kind: 'reorderGroups'; ids: string[] }
  | { kind: 'createSection'; groupId: string; input: CreateSkillSectionInput }
  | { kind: 'updateSection'; sectionId: string; input: UpdateSkillSectionInput }
  | { kind: 'deleteSection'; sectionId: string }
  | { kind: 'reorderSections'; groupId: string; ids: string[] }
  | { kind: 'createSkill'; sectionId: string; input: CreateSkillInput }
  | { kind: 'updateSkill'; skillId: string; input: UpdateSkillInput }
  | { kind: 'deleteSkill'; skillId: string }
  | { kind: 'reorderSkills'; sectionId: string; ids: string[] };

function endpoint(change: TaxonomyChange): { path: string; options: RequestOptions } {
  const P = SKILL_TAXONOMY_PATHS;
  switch (change.kind) {
    case 'createGroup':
      return { path: P.groups, options: { method: 'POST', body: change.input } };
    case 'updateGroup':
      return { path: P.group(change.groupId), options: { method: 'PATCH', body: change.input } };
    case 'deleteGroup':
      return { path: P.group(change.groupId), options: { method: 'DELETE' } };
    case 'reorderGroups':
      return { path: P.groupsOrder, options: { method: 'PUT', body: { ids: change.ids } } };
    case 'createSection':
      return {
        path: P.groupSections(change.groupId),
        options: { method: 'POST', body: change.input },
      };
    case 'updateSection':
      return {
        path: P.section(change.sectionId),
        options: { method: 'PATCH', body: change.input },
      };
    case 'deleteSection':
      return { path: P.section(change.sectionId), options: { method: 'DELETE' } };
    case 'reorderSections':
      return {
        path: P.sectionsOrder(change.groupId),
        options: { method: 'PUT', body: { ids: change.ids } },
      };
    case 'createSkill':
      return {
        path: P.sectionSkills(change.sectionId),
        options: { method: 'POST', body: change.input },
      };
    case 'updateSkill':
      return { path: P.skill(change.skillId), options: { method: 'PATCH', body: change.input } };
    case 'deleteSkill':
      return { path: P.skill(change.skillId), options: { method: 'DELETE' } };
    case 'reorderSkills':
      return {
        path: P.skillsOrder(change.sectionId),
        options: { method: 'PUT', body: { ids: change.ids } },
      };
  }
}

export function requestTaxonomyChange(change: TaxonomyChange): Promise<SkillTaxonomyView> {
  const { path, options } = endpoint(change);
  return apiRequest<SkillTaxonomyView>(path, options);
}

/** Our copy is behind the server: someone else changed the tree meanwhile. */
export function isStaleTaxonomyError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.code === ErrorCodes.SKILL_TAXONOMY_STALE_ORDER || error.code === ErrorCodes.NOT_FOUND)
  );
}

/** Keeps the newer of two copies, so a slow response never rolls the view back. */
export function newerTaxonomy(
  current: SkillTaxonomyView | undefined,
  incoming: SkillTaxonomyView,
): SkillTaxonomyView {
  return current && current.revision > incoming.revision ? current : incoming;
}

export function useSkillTaxonomyQuery() {
  return useQuery({
    queryKey: SKILL_TAXONOMY_QUERY_KEYS.tree,
    queryFn: () => apiRequest<SkillTaxonomyView>(SKILL_TAXONOMY_PATHS.root),
    // Every write into this query (fetch results included) keeps the newer
    // revision: a slow refetch that lands after a successful write must not
    // roll the tree back, or the next reorder is sent against old ids.
    structuralSharing: (current, incoming) =>
      newerTaxonomy(current as SkillTaxonomyView | undefined, incoming as SkillTaxonomyView),
  });
}

export function useSkillUsageQuery() {
  return useQuery({
    queryKey: SKILL_TAXONOMY_QUERY_KEYS.usage,
    queryFn: () => apiRequest<SkillUsageResponse>(SKILL_TAXONOMY_PATHS.usage),
    // Counts decide whether Delete is enabled; others edit profiles and roles
    // while this tab sits in the background. One aggregate read, so refresh
    // on every return to the tab, not only once stale.
    refetchOnWindowFocus: 'always',
  });
}

export function useSkillTaxonomyMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: requestTaxonomyChange,
    // A tree read still in flight predates this write; drop it rather than
    // let it race the write's own (newer) response.
    onMutate: () => queryClient.cancelQueries({ queryKey: SKILL_TAXONOMY_QUERY_KEYS.tree }),
    onSuccess: (taxonomy) => {
      queryClient.setQueryData<SkillTaxonomyView>(SKILL_TAXONOMY_QUERY_KEYS.tree, (current) =>
        newerTaxonomy(current, taxonomy),
      );
    },
    onError: (error) => {
      if (isStaleTaxonomyError(error)) {
        return queryClient.invalidateQueries({ queryKey: SKILL_TAXONOMY_QUERY_KEYS.tree });
      }
    },
    // Any write, failed ones included (a 409 SKILL_IN_USE means our counts
    // were stale), refreshes the usage counts.
    onSettled: () => queryClient.invalidateQueries({ queryKey: SKILL_TAXONOMY_QUERY_KEYS.usage }),
  });
}
