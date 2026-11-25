'use client';

import { useCallback } from 'react';
import toast from 'react-hot-toast';

import { useSkillTaxonomyMutation, type TaxonomyChange } from '@/api/skillTaxonomy';
import { taxonomyErrorText } from '@/lib/skillTaxonomy';
import type { SkillTaxonomyView } from '@/shared/taxonomy/skill-taxonomy';

import { useSkills } from './SkillsContext';

export interface RunOptions {
  /** Toast on success. Leave out when the screen already shows the result (moves). */
  success?: string;
  /** Claim an error (e.g. show it on a form field); return true to skip the toast. */
  onError?: (error: unknown) => boolean;
}

/**
 * Every taxonomy write goes through here: errors become a toast in the
 * taxonomy's own words unless the caller claims them. Resolves with the fresh
 * taxonomy, or null when the write failed — it never rejects.
 */
export function useTaxonomyAction() {
  const { taxonomy } = useSkills();
  const mutation = useSkillTaxonomyMutation();
  const { mutateAsync } = mutation;

  const run = useCallback(
    async (change: TaxonomyChange, options: RunOptions = {}): Promise<SkillTaxonomyView | null> => {
      try {
        const next = await mutateAsync(change);
        if (options.success) toast.success(options.success);
        return next;
      } catch (error: unknown) {
        if (!options.onError?.(error)) toast.error(taxonomyErrorText(error, taxonomy));
        return null;
      }
    },
    [mutateAsync, taxonomy],
  );

  return { run, pending: mutation.isPending };
}
