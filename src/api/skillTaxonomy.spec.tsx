import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api';
import { createQueryClient } from '@/lib/queryClient';
import { setSession } from '@/stores/session';
import { SKILL_LEVEL_SCALES, type SkillTaxonomyView } from '@/shared/taxonomy/skill-taxonomy';

import {
  isStaleTaxonomyError,
  newerTaxonomy,
  requestTaxonomyChange,
  SKILL_TAXONOMY_QUERY_KEYS,
  useSkillTaxonomyMutation,
  useSkillTaxonomyQuery,
  useSkillUsageQuery,
  type TaxonomyChange,
} from './skillTaxonomy';

const API = 'http://localhost:3000/v1/admin/skill-taxonomy';

const PAIR = {
  accessToken: 'access-1',
  refreshToken: 'refresh-1',
  expiresIn: 600,
  user: {
    id: 'adm-1',
    role: 'ADMIN' as const,
    roleConfirmed: true,
    locale: 'en',
    fullName: null,
    email: 'admin@onset.dev',
  },
};

const taxonomy = (revision: number): SkillTaxonomyView => ({
  revision,
  groups: [],
  levelScales: [...SKILL_LEVEL_SCALES],
});

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const LABEL = { ar: 'سباحة', en: 'Swimming' };

describe('requestTaxonomyChange', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    window.localStorage.clear();
    setSession(PAIR);
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  const cases: [TaxonomyChange, string, string, unknown][] = [
    [
      { kind: 'createGroup', input: { name: LABEL, icon: 'star', audience: 'ALL' } },
      'POST',
      '/groups',
      { name: LABEL, icon: 'star', audience: 'ALL' },
    ],
    [
      { kind: 'updateGroup', groupId: 'g/1', input: { archived: true } },
      'PATCH',
      '/groups/g%2F1',
      { archived: true },
    ],
    [{ kind: 'deleteGroup', groupId: 'g1' }, 'DELETE', '/groups/g1', undefined],
    [{ kind: 'reorderGroups', ids: ['b', 'a'] }, 'PUT', '/groups-order', { ids: ['b', 'a'] }],
    [
      { kind: 'createSection', groupId: 'g1', input: { title: null, levels: 'LANG' } },
      'POST',
      '/groups/g1/sections',
      { title: null, levels: 'LANG' },
    ],
    [
      { kind: 'updateSection', sectionId: 's1', input: { levels: null } },
      'PATCH',
      '/sections/s1',
      { levels: null },
    ],
    [{ kind: 'deleteSection', sectionId: 's1' }, 'DELETE', '/sections/s1', undefined],
    [
      { kind: 'reorderSections', groupId: 'g1', ids: ['s2', 's1'] },
      'PUT',
      '/groups/g1/sections-order',
      { ids: ['s2', 's1'] },
    ],
    [
      {
        kind: 'createSkill',
        sectionId: 's1',
        input: { label: LABEL, warn: true, hideForKids: false },
      },
      'POST',
      '/sections/s1/skills',
      { label: LABEL, warn: true, hideForKids: false },
    ],
    [
      { kind: 'updateSkill', skillId: 'k1', input: { sectionId: 's2' } },
      'PATCH',
      '/skills/k1',
      { sectionId: 's2' },
    ],
    [{ kind: 'deleteSkill', skillId: 'k1' }, 'DELETE', '/skills/k1', undefined],
    [
      { kind: 'reorderSkills', sectionId: 's1', ids: ['k2', 'k1'] },
      'PUT',
      '/sections/s1/skills-order',
      { ids: ['k2', 'k1'] },
    ],
  ];

  it.each(cases)('%o → %s %s', async (change, method, path, body) => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, taxonomy(7)));

    const result = await requestTaxonomyChange(change);

    expect(result).toEqual(taxonomy(7));
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(`${API}${path}`);
    expect(init?.method).toBe(method);
    expect(init?.body === undefined ? undefined : JSON.parse(String(init.body))).toEqual(body);
  });
});

describe('isStaleTaxonomyError', () => {
  it('flags a stale reorder and a vanished node, nothing else', () => {
    const err = (status: number, code: string) => new ApiError(status, code, 'x');
    expect(isStaleTaxonomyError(err(409, 'SKILL_TAXONOMY_STALE_ORDER'))).toBe(true);
    expect(isStaleTaxonomyError(err(404, 'NOT_FOUND'))).toBe(true);
    expect(isStaleTaxonomyError(err(409, 'SKILL_IN_USE'))).toBe(false);
    expect(isStaleTaxonomyError(new Error('boom'))).toBe(false);
  });
});

describe('newerTaxonomy', () => {
  it('never rolls the cached copy back to an older revision', () => {
    expect(newerTaxonomy(undefined, taxonomy(3)).revision).toBe(3);
    expect(newerTaxonomy(taxonomy(2), taxonomy(3)).revision).toBe(3);
    expect(newerTaxonomy(taxonomy(5), taxonomy(3)).revision).toBe(5);
  });
});

describe('taxonomy hooks', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    window.localStorage.clear();
    setSession(PAIR);
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    focusManager.setFocused(undefined);
  });

  function wrapperFor(client: QueryClient) {
    return function Wrapper({ children }: { children: ReactNode }) {
      return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    };
  }

  function setupMutation() {
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    client.setQueryData(SKILL_TAXONOMY_QUERY_KEYS.tree, taxonomy(4));
    client.setQueryData(SKILL_TAXONOMY_QUERY_KEYS.usage, { bySkillId: {} });
    const hook = renderHook(() => useSkillTaxonomyMutation(), { wrapper: wrapperFor(client) });
    return { client, hook };
  }

  /** The page's pair: the tree read and the writes, on the app's query defaults. */
  async function setupTreeAndMutation() {
    const client = createQueryClient();
    fetchMock.mockResolvedValueOnce(jsonResponse(200, taxonomy(4)));
    const hook = renderHook(
      () => ({ tree: useSkillTaxonomyQuery(), write: useSkillTaxonomyMutation() }),
      { wrapper: wrapperFor(client) },
    );
    await waitFor(() => expect(hook.result.current.tree.data?.revision).toBe(4));
    return { client, hook };
  }

  it('replaces the cached tree with the response and refreshes usage after any write', async () => {
    const { client, hook } = setupMutation();
    fetchMock.mockResolvedValueOnce(jsonResponse(200, taxonomy(5)));

    await act(() => hook.result.current.mutateAsync({ kind: 'reorderGroups', ids: ['b', 'a'] }));

    expect(client.getQueryData(SKILL_TAXONOMY_QUERY_KEYS.tree)).toEqual(taxonomy(5));
    expect(client.getQueryState(SKILL_TAXONOMY_QUERY_KEYS.usage)?.isInvalidated).toBe(true);
  });

  it('on a stale order marks the tree stale, and still refreshes usage', async () => {
    const { client, hook } = setupMutation();
    fetchMock.mockResolvedValueOnce(
      jsonResponse(409, { code: 'SKILL_TAXONOMY_STALE_ORDER', status: 409, title: 'Stale' }),
    );

    await act(() =>
      hook.result.current
        .mutateAsync({ kind: 'reorderGroups', ids: ['a', 'b'] })
        .catch(() => undefined),
    );

    await waitFor(() =>
      expect(client.getQueryState(SKILL_TAXONOMY_QUERY_KEYS.tree)?.isInvalidated).toBe(true),
    );
    expect(client.getQueryState(SKILL_TAXONOMY_QUERY_KEYS.usage)?.isInvalidated).toBe(true);
  });

  it('keeps the newer tree when a later read answers with an older revision', async () => {
    const { client, hook } = await setupTreeAndMutation();
    fetchMock.mockResolvedValueOnce(jsonResponse(200, taxonomy(5)));
    await act(() =>
      hook.result.current.write.mutateAsync({ kind: 'reorderGroups', ids: ['b', 'a'] }),
    );

    fetchMock.mockResolvedValueOnce(jsonResponse(200, taxonomy(4)));
    await act(() => client.refetchQueries({ queryKey: SKILL_TAXONOMY_QUERY_KEYS.tree }));

    // The refetch has settled into the cache by now. The hook's render comes
    // later: Query notifies its observers on a timer that act() does not wait
    // for, so read the cache here and wait for the render.
    expect(client.getQueryData<SkillTaxonomyView>(SKILL_TAXONOMY_QUERY_KEYS.tree)?.revision).toBe(
      5,
    );
    await waitFor(() => expect(hook.result.current.tree.data?.revision).toBe(5));
  });

  it('drops a tree read already in flight when a write starts', async () => {
    const { client, hook } = await setupTreeAndMutation();
    const treeState = () => client.getQueryState(SKILL_TAXONOMY_QUERY_KEYS.tree);
    let answerSlowRead: (response: Response) => void = () => undefined;
    fetchMock.mockImplementationOnce(
      () => new Promise<Response>((resolve) => (answerSlowRead = resolve)),
    );
    act(() => void client.refetchQueries({ queryKey: SKILL_TAXONOMY_QUERY_KEYS.tree }));
    await waitFor(() => expect(treeState()?.fetchStatus).toBe('fetching'));

    fetchMock.mockResolvedValueOnce(jsonResponse(200, taxonomy(5)));
    await act(() =>
      hook.result.current.write.mutateAsync({ kind: 'reorderGroups', ids: ['b', 'a'] }),
    );
    expect(treeState()?.fetchStatus).toBe('idle');

    await act(async () => answerSlowRead(jsonResponse(200, taxonomy(4))));
    expect(treeState()?.data).toEqual(taxonomy(5));
  });

  it('refreshes usage counts whenever the tab regains focus, even while fresh', async () => {
    const client = createQueryClient();
    fetchMock.mockImplementation(async () => jsonResponse(200, { bySkillId: {} }));
    const hook = renderHook(() => useSkillUsageQuery(), { wrapper: wrapperFor(client) });
    await waitFor(() => expect(hook.result.current.isSuccess).toBe(true));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });
});
