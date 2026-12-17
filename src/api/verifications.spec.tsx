import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createQueryClient } from '@/lib/queryClient';

import { PROJECT_QUERY_KEYS } from './projects';
import {
  useApproveVerificationMutation,
  useRejectVerificationMutation,
  VERIFICATION_QUERY_KEYS,
} from './verifications';

vi.mock('@/lib/sound', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/sound')>()),
  playCue: vi.fn(),
}));

const fetchMock = vi.fn<typeof fetch>();

function seeded(): QueryClient {
  const client = createQueryClient();
  client.setQueryData(VERIFICATION_QUERY_KEYS.list('PENDING'), []);
  client.setQueryData(PROJECT_QUERY_KEYS.review('p1'), { project: { id: 'p1' } });
  client.setQueryData(PROJECT_QUERY_KEYS.review('p2'), { project: { id: 'p2' } });
  client.setQueryData(PROJECT_QUERY_KEYS.list({ status: 'PENDING_REVIEW' }), []);
  return client;
}

function wrapperFor(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

const invalidated = (client: QueryClient, key: readonly unknown[]) =>
  client.getQueryState(key)?.isInvalidated;

describe('verification decisions', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockImplementation(
      async () =>
        new Response(JSON.stringify({ id: 'v1' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  // A decision can change a producer's verificationSummary, which every
  // project review view carries along with the first-publish gate.
  it('an approval makes the queue and every project review stale', async () => {
    const client = seeded();
    const { result } = renderHook(() => useApproveVerificationMutation(), {
      wrapper: wrapperFor(client),
    });

    await result.current.mutateAsync({ id: 'v1', input: {} });

    expect(invalidated(client, VERIFICATION_QUERY_KEYS.list('PENDING'))).toBe(true);
    expect(invalidated(client, PROJECT_QUERY_KEYS.review('p1'))).toBe(true);
    expect(invalidated(client, PROJECT_QUERY_KEYS.review('p2'))).toBe(true);
    // The project queue itself does not depend on verifications.
    expect(invalidated(client, PROJECT_QUERY_KEYS.list({ status: 'PENDING_REVIEW' }))).toBe(false);
  });

  it('so does a rejection', async () => {
    const client = seeded();
    const { result } = renderHook(() => useRejectVerificationMutation(), {
      wrapper: wrapperFor(client),
    });

    await result.current.mutateAsync({ id: 'v1', input: { reason: 'Blurry scan' } });

    expect(invalidated(client, VERIFICATION_QUERY_KEYS.list('PENDING'))).toBe(true);
    expect(invalidated(client, PROJECT_QUERY_KEYS.review('p1'))).toBe(true);
  });
});
