import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api', () => ({
  apiRequest: vi.fn().mockRejectedValue(new Error('offline')),
}));

import { useLogoutMutation } from './auth';

describe('useLogoutMutation', () => {
  it('clears the query cache even when the revoke call fails', async () => {
    const client = new QueryClient();
    client.setQueryData(['admin', 'users', 'detail', 'u1'], { secret: true });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useLogoutMutation(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync().catch(() => undefined);
    });

    expect(client.getQueryData(['admin', 'users', 'detail', 'u1'])).toBeUndefined();
  });
});
