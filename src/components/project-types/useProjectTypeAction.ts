'use client';

import { useCallback } from 'react';
import toast from 'react-hot-toast';

import { useProjectTypeMutation, type ProjectTypeChange } from '@/api/projectTypes';
import { projectTypeErrorText } from '@/lib/projectTypes';
import type { ProjectTypeTaxonomyView } from '@/shared/taxonomy/project-types';

export interface RunOptions {
  /** Toast on success. Leave out when the screen already shows the result (moves). */
  success?: string;
  /** Claim an error (e.g. show it in the form); return true to skip the toast. */
  onError?: (error: unknown) => boolean;
}

/**
 * Every project type write goes through here: errors become a toast in the
 * list's own words unless the caller claims them. Resolves with the fresh
 * list, or null when the write failed — it never rejects.
 */
export function useProjectTypeAction(view: ProjectTypeTaxonomyView) {
  const mutation = useProjectTypeMutation();
  const { mutateAsync } = mutation;

  const run = useCallback(
    async (
      change: ProjectTypeChange,
      options: RunOptions = {},
    ): Promise<ProjectTypeTaxonomyView | null> => {
      try {
        const next = await mutateAsync(change);
        if (options.success) toast.success(options.success);
        return next;
      } catch (error: unknown) {
        if (!options.onError?.(error)) toast.error(projectTypeErrorText(error, view));
        return null;
      }
    },
    [mutateAsync, view],
  );

  return { run, pending: mutation.isPending };
}
