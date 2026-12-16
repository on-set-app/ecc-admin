import { useMemo, useSyncExternalStore } from 'react';
import { vi } from 'vitest';

// =============================================================================
// A stand-in for next/navigation on pages that keep their state in the URL:
//   vi.mock('next/navigation', async () => (await import('@/test/urlRouter')).navigation);
//
// What it shares with Next: useSearchParams reads the current location and
// returns one read-only object per URL (a write throws, as on Next's
// ReadonlyURLSearchParams), and `replace` re-renders whoever reads it.
// Where it differs: `replace` moves the location synchronously, while Next
// navigates in a transition, so a test never sees the render in between
// (stub `replace` with a no-op to hold the old URL). `push` only records.
//
// Reset with `replace.mockClear()` (mockReset would drop the behaviour).
// =============================================================================

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

const readSearch = () => window.location.search;

const READ_ONLY = 'Search params are read-only; change the URL with router.replace.';
const WRITES = ['append', 'delete', 'set', 'sort'] as const;

/** URLSearchParams whose writes throw, like Next's ReadonlyURLSearchParams. */
function readonlyParams(search: string): URLSearchParams {
  const params = new URLSearchParams(search);
  const refuse = () => {
    throw new Error(READ_ONLY);
  };
  for (const write of WRITES) Object.defineProperty(params, write, { value: refuse });
  return params;
}

export const replace = vi.fn((url: string) => {
  window.history.replaceState(null, '', url);
  listeners.forEach((listener) => listener());
});
export const push = vi.fn();

export const navigation = {
  useRouter: () => ({ replace, push }),
  useSearchParams: () => {
    const search = useSyncExternalStore(subscribe, readSearch);
    return useMemo(() => readonlyParams(search), [search]);
  },
};
