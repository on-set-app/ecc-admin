'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

/**
 * One query-string parameter as state (shareable, survives refresh). Unknown
 * values parse to the default. Needs a Suspense boundary (useSearchParams).
 */
export function useSearchParamState<T extends string>(
  name: string,
  parse: (raw: string | null) => T,
): [T, (next: T) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const value = parse(params.get(name));
  const setValue = useCallback(
    (next: T) => {
      const query = new URLSearchParams(params.toString());
      query.set(name, next);
      router.replace(`${pathname}?${query.toString()}`, { scroll: false });
    },
    [name, params, pathname, router],
  );
  return [value, setValue];
}
