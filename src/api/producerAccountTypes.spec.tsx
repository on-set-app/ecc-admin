import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createQueryClient } from '@/lib/queryClient';
import {
  PRODUCER_ACCOUNT_TYPE_TAXONOMY_SEED,
  type ProducerAccountTypeTaxonomyView,
} from '@/shared/taxonomy/producer-account-types';

import {
  newerAccountTypes,
  PRODUCER_ACCOUNT_TYPE_QUERY_KEYS as KEYS,
  reloadProducerAccountTypes,
  requestAccountTypeChange,
  useProducerAccountTypeMutation,
} from './producerAccountTypes';

const API = 'http://localhost:3000/v1/admin/producer-account-types';
const at = (revision: number): ProducerAccountTypeTaxonomyView => ({
  ...PRODUCER_ACCOUNT_TYPE_TAXONOMY_SEED,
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
  return renderHook(() => useProducerAccountTypeMutation(), { wrapper }).result;
}

const invalidated = (client: QueryClient, key: readonly unknown[]) =>
  client.getQueryState(key)?.isInvalidated;

describe('producer account type writes', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('sends each change to its route', async () => {
    fetchMock.mockImplementation(async () => json(at(8)));

    await requestAccountTypeChange({
      kind: 'create',
      input: { group: 'AGENCY', label: { ar: 'وكالة كاستينج', en: 'Casting agency' } },
    });
    await requestAccountTypeChange({ kind: 'update', typeId: 'pat 1', input: { archived: true } });
    await requestAccountTypeChange({ kind: 'reorder', group: 'BRAND', ids: ['b', 'a'] });

    const calls = fetchMock.mock.calls.map(([url, init]) => [
      init?.method,
      String(url).replace(API, ''),
      init?.body ? JSON.parse(String(init.body)) : undefined,
    ]);
    expect(calls).toEqual([
      ['POST', '/types', { group: 'AGENCY', label: { ar: 'وكالة كاستينج', en: 'Casting agency' } }],
      ['PATCH', '/types/pat%201', { archived: true }],
      ['PUT', '/groups/BRAND/types-order', { ids: ['b', 'a'] }],
    ]);
  });

  it('replaces the cached list with the answer and refreshes usage', async () => {
    fetchMock.mockImplementation(async () => json(at(8)));
    const client = seeded(7);

    await mutationIn(client).current.mutateAsync({
      kind: 'update',
      typeId: 'pat_brand',
      input: { archived: true },
    });

    expect(client.getQueryData<ProducerAccountTypeTaxonomyView>(KEYS.list)?.revision).toBe(8);
    expect(invalidated(client, KEYS.list)).toBe(false);
    expect(invalidated(client, KEYS.usage)).toBe(true);
  });

  it('reloads the list after a stale order', async () => {
    fetchMock.mockImplementation(async () =>
      json({ code: 'PRODUCER_ACCOUNT_TYPE_STALE_ORDER', status: 409, title: 'Stale' }, 409),
    );
    const client = seeded(7);

    await expect(
      mutationIn(client).current.mutateAsync({ kind: 'reorder', group: 'AGENCY', ids: ['x'] }),
    ).rejects.toMatchObject({ code: 'PRODUCER_ACCOUNT_TYPE_STALE_ORDER' });

    expect(invalidated(client, KEYS.list)).toBe(true);
  });

  it('reloads the list on demand and answers with the fresh copy', async () => {
    fetchMock.mockImplementation(async () => json(at(9)));
    const client = seeded(7);

    const fresh = await reloadProducerAccountTypes(client);

    expect(fresh?.revision).toBe(9);
    expect(client.getQueryData<ProducerAccountTypeTaxonomyView>(KEYS.list)?.revision).toBe(9);
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([API]);
  });

  it('rejects when the reload fails, rather than answering with the old copy', async () => {
    fetchMock.mockImplementation(async () => json({ title: 'Down' }, 503));
    const client = seeded(7);

    await expect(reloadProducerAccountTypes(client)).rejects.toBeDefined();
  });

  it('keeps the newer copy when an older one arrives late', () => {
    expect(newerAccountTypes(at(9), at(8)).revision).toBe(9);
    expect(newerAccountTypes(at(8), at(9)).revision).toBe(9);
    expect(newerAccountTypes(undefined, at(1)).revision).toBe(1);
  });
});
