'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

import { withParams } from '@/lib/urlFilters';

export const SkillsParams = {
  GROUP: 'group',
  QUERY: 'q',
} as const satisfies Record<string, string>;

/**
 * The selected group and the search live in the URL so a view can be shared
 * or reloaded. Written with history.replaceState (Next syncs it into
 * useSearchParams) so typing a search does not stack history entries.
 */
export function useSkillsUrlState() {
  const params = useSearchParams();
  const pathname = usePathname();

  const write = useCallback(
    (changes: Record<string, string | undefined>) =>
      window.history.replaceState(null, '', withParams(pathname, params, changes)),
    [params, pathname],
  );

  return {
    groupId: params.get(SkillsParams.GROUP) ?? undefined,
    query: params.get(SkillsParams.QUERY) ?? '',
    write,
  };
}
