import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api';
import type { ContentVisibilityView, HideContentInput, UnhideContentInput } from '@/shared';

// /v1/admin/moderation — the reversible takedown of a project or profile.
// Hide/unhide touches the project queue, user pages and the report queue,
// so every admin read is invalidated afterwards.

function useInvalidateAdmin() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['admin'] });
}

export function useHideContentMutation() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: (input: HideContentInput) =>
      apiRequest<ContentVisibilityView>('/admin/moderation/hide', { method: 'POST', body: input }),
    onSettled: () => invalidate(),
  });
}

export function useUnhideContentMutation() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: (input: UnhideContentInput) =>
      apiRequest<ContentVisibilityView>('/admin/moderation/unhide', {
        method: 'POST',
        body: input,
      }),
    onSettled: () => invalidate(),
  });
}
