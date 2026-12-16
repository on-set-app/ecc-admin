import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createQueryClient } from '@/lib/queryClient';
import type { AdminTalentBlockList } from '@/shared/dto/admin-talent-block';

import { talentBlocksPath, useAdminTalentBlocksQuery } from './talentBlocks';

const EMPTY: AdminTalentBlockList = { items: [], total: 0, page: 2, pageSize: 20 };

const fetchMock = vi.fn<typeof fetch>();

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={createQueryClient()}>{children}</QueryClientProvider>;
}

describe('talentBlocksPath', () => {
  it('asks for the first page at the shared page size when nothing is filtered', () => {
    expect(talentBlocksPath({})).toBe('/admin/talent-blocks?page=1&pageSize=20');
  });

  it('sends each filter that is set, trimmed', () => {
    expect(
      talentBlocksPath({ reason: 'SCAM', talentId: ' tp-1 ', producerId: 'pp-1', page: 3 }),
    ).toBe('/admin/talent-blocks?reason=SCAM&talentId=tp-1&producerId=pp-1&page=3&pageSize=20');
  });

  it('drops blank ids', () => {
    expect(talentBlocksPath({ talentId: '  ', producerId: '' })).toBe(
      '/admin/talent-blocks?page=1&pageSize=20',
    );
  });
});

describe('useAdminTalentBlocksQuery', () => {
  beforeEach(() => {
    fetchMock.mockReset().mockImplementation(
      async () =>
        new Response(JSON.stringify(EMPTY), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('reads GET /admin/talent-blocks with the filters', async () => {
    const { result } = renderHook(
      () => useAdminTalentBlocksQuery({ producerId: 'pp-nile', page: 2 }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.data).toEqual(EMPTY));
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      'http://localhost:3000/v1/admin/talent-blocks?producerId=pp-nile&page=2&pageSize=20',
    );
  });
});
