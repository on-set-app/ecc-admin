import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createQueryClient } from '@/lib/queryClient';
import { PROJECT_TYPE_TAXONOMY_SEED } from '@/shared/taxonomy/project-type-seed';
import type { ProjectTypeTaxonomyView } from '@/shared/taxonomy/project-types';

import {
  newerProjectTypes,
  PROJECT_TYPE_QUERY_KEYS as KEYS,
  reloadProjectTypes,
  requestProjectTypeChange,
  useProjectTypeMutation,
} from './projectTypes';

const API = 'http://localhost:3000/v1/admin/project-types';
const at = (revision: number): ProjectTypeTaxonomyView => ({
  ...PROJECT_TYPE_TAXONOMY_SEED,
  revision,
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const fetchMock = vi.fn<typeof fetch>();

function seeded(revision: number): QueryClient {
  const client = createQueryClient();
  client.setQueryData(KEYS.list, at(revision));
  client.setQueryData(KEYS.usage, { byTypeId: {} });
  return client;
}

function mutationIn(client: QueryClient) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useProjectTypeMutation(), { wrapper }).result;
}

const invalidated = (client: QueryClient, key: readonly unknown[]) =>
  client.getQueryState(key)?.isInvalidated;

describe('project type writes', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('sends each change to its route', async () => {
    fetchMock.mockImplementation(async () => json(at(8)));
    const label = { ar: 'وثائقي', en: 'Documentary' };

    await requestProjectTypeChange({ kind: 'createGroup', input: { name: label } });
    await requestProjectTypeChange({
      kind: 'updateGroup',
      groupId: 'ptg 1',
      input: { archived: true },
    });
    await requestProjectTypeChange({ kind: 'reorderGroups', ids: ['b', 'a'] });
    await requestProjectTypeChange({
      kind: 'createType',
      groupId: 'ptg_general',
      input: { label, legacyType: 'FILM' },
    });
    await requestProjectTypeChange({
      kind: 'updateType',
      typeId: 'pt 1',
      input: { groupId: 'ptg_2', legacyType: 'WEB' },
    });
    await requestProjectTypeChange({ kind: 'reorderTypes', groupId: 'ptg_general', ids: ['y'] });

    const calls = fetchMock.mock.calls.map(([url, init]) => [
      init?.method,
      String(url).replace(API, ''),
      init?.body ? JSON.parse(String(init.body)) : undefined,
    ]);
    expect(calls).toEqual([
      ['POST', '/groups', { name: label }],
      ['PATCH', '/groups/ptg%201', { archived: true }],
      ['PUT', '/groups-order', { ids: ['b', 'a'] }],
      ['POST', '/groups/ptg_general/types', { label, legacyType: 'FILM' }],
      ['PATCH', '/types/pt%201', { groupId: 'ptg_2', legacyType: 'WEB' }],
      ['PUT', '/groups/ptg_general/types-order', { ids: ['y'] }],
    ]);
  });

  it('replaces the cached list with the answer and refreshes usage', async () => {
    fetchMock.mockImplementation(async () => json(at(8)));
    const client = seeded(7);

    await mutationIn(client).current.mutateAsync({
      kind: 'updateType',
      typeId: 'pt_film',
      input: { archived: true },
    });

    expect(client.getQueryData<ProjectTypeTaxonomyView>(KEYS.list)?.revision).toBe(8);
    expect(invalidated(client, KEYS.list)).toBe(false);
    expect(invalidated(client, KEYS.usage)).toBe(true);
  });

  it('never rolls the list back to an older answer', async () => {
    fetchMock.mockImplementation(async () => json(at(6)));
    const client = seeded(7);

    await mutationIn(client).current.mutateAsync({ kind: 'reorderGroups', ids: ['ptg_general'] });

    expect(client.getQueryData<ProjectTypeTaxonomyView>(KEYS.list)?.revision).toBe(7);
  });

  it.each(['PROJECT_TYPE_STALE_ORDER', 'NOT_FOUND'])('reloads the list after %s', async (code) => {
    fetchMock.mockImplementation(async () => json({ code, status: 409, title: 'Stale' }, 409));
    const client = seeded(7);

    await expect(
      mutationIn(client).current.mutateAsync({ kind: 'reorderTypes', groupId: 'g', ids: ['x'] }),
    ).rejects.toMatchObject({ code });

    expect(invalidated(client, KEYS.list)).toBe(true);
  });

  it('leaves the list alone after a duplicate', async () => {
    fetchMock.mockImplementation(async () =>
      json({ code: 'PROJECT_TYPE_DUPLICATE', status: 409, title: 'Duplicate' }, 409),
    );
    const client = seeded(7);

    await expect(
      mutationIn(client).current.mutateAsync({
        kind: 'createGroup',
        input: { name: { ar: 'عام', en: 'General' } },
      }),
    ).rejects.toMatchObject({ code: 'PROJECT_TYPE_DUPLICATE' });

    expect(invalidated(client, KEYS.list)).toBe(false);
  });

  it('reloads the list on demand and answers with the fresh copy', async () => {
    fetchMock.mockImplementation(async () => json(at(9)));
    const client = seeded(7);

    const fresh = await reloadProjectTypes(client);

    expect(fresh?.revision).toBe(9);
    expect(client.getQueryData<ProjectTypeTaxonomyView>(KEYS.list)?.revision).toBe(9);
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([API]);
  });

  it('rejects when the reload fails, rather than answering with the old copy', async () => {
    fetchMock.mockImplementation(async () => json({ title: 'Down' }, 503));
    const client = seeded(7);

    await expect(reloadProjectTypes(client)).rejects.toBeDefined();
  });

  it('keeps the newer copy when an older one arrives late', () => {
    expect(newerProjectTypes(at(9), at(8)).revision).toBe(9);
    expect(newerProjectTypes(at(8), at(9)).revision).toBe(9);
    expect(newerProjectTypes(undefined, at(1)).revision).toBe(1);
  });
});
