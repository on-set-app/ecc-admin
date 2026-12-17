'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import toast from 'react-hot-toast';

import {
  reloadProjectTypes,
  useProjectTypeMutation,
  type ProjectTypeChange,
} from '@/api/projectTypes';
import { ApiError } from '@/lib/api';
import { projectTypeErrorText } from '@/lib/projectTypes';
import { ErrorCodes } from '@/shared';
import type { ProjectTypeTaxonomyView } from '@/shared/taxonomy/project-types';

export interface RunOptions {
  /** Toast on success. Leave out when the screen already shows the result (moves). */
  success?: string;
  /** Claim an error (e.g. show it in the form); return true to skip the toast. */
  onError?: (error: unknown) => boolean;
}

const isDuplicate = (error: unknown) =>
  error instanceof ApiError && error.code === ErrorCodes.PROJECT_TYPE_DUPLICATE;

/**
 * Every project type write goes through here: errors become a toast in the
 * list's own words unless the caller claims them. Resolves with the fresh
 * list, or null when the write failed — it never rejects.
 *
 * A duplicate names the clash by id, often a type or group someone else just
 * added or restored, which our copy may lack or show archived: the list is
 * reloaded so the clash shows on the page, and the toast names it from that
 * fresh copy (generic copy if the reload fails, never the old copy's guess).
 */
export function useProjectTypeAction(view: ProjectTypeTaxonomyView) {
  const queryClient = useQueryClient();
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
        if (options.onError?.(error)) return null;
        const named = isDuplicate(error)
          ? await reloadProjectTypes(queryClient).catch(() => undefined)
          : view;
        toast.error(projectTypeErrorText(error, named));
        return null;
      }
    },
    [mutateAsync, queryClient, view],
  );

  return { run, pending: mutation.isPending };
}
