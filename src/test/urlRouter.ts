import { useSyncExternalStore } from 'react';
import { vi } from 'vitest';

// =============================================================================
// A stand-in for next/navigation on pages that keep their state in the URL.
// Like Next's router, `replace` moves the location and re-renders whoever
// reads the search params, so a test sees what the next click starts from.
//
//   vi.mock('next/navigation', async () => (await import('@/test/urlRouter')).navigation);
//
// Reset with `replace.mockClear()` (mockReset would drop the behaviour).
// =============================================================================

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const replace = vi.fn((url: string) => {
  window.history.replaceState(null, '', url);
  listeners.forEach((listener) => listener());
});
export const push = vi.fn();

export const navigation = {
  useRouter: () => ({ replace, push }),
  useSearchParams: () =>
    new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search)),
};
