import { QueryClient } from '@tanstack/react-query';

// Clubfeast defaults: an admin queue should not silently refetch under the
// operator's cursor, and a failed admin call should surface, not retry.
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        staleTime: 30_000,
      },
      mutations: { retry: false },
    },
  });
}
