'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { reloadProjectTypes } from '@/api/projectTypes';
import { ApiError } from '@/lib/api';
import {
  archivedDuplicateGroup,
  archivedDuplicateType,
  projectTypeErrorText,
  type ProjectTypeLocation,
} from '@/lib/projectTypes';
import { ErrorCodes } from '@/shared';
import type { ProjectTypeGroupView } from '@/shared/taxonomy/project-types';

/** A 409 duplicate, shown in the form: what clashes and, if archived, what to restore. */
export interface Clash {
  message: string;
  restoreType?: ProjectTypeLocation;
  restoreGroup?: ProjectTypeGroupView;
}

/**
 * A 409 PROJECT_TYPE_DUPLICATE names the clash by id, which our copy of the
 * list may not have yet, or may show archived when it no longer is. `claim`
 * takes such an error from a write, reloads the list and judges the clash
 * against the fresh copy: Restore is offered only when that says archived.
 */
export function useDuplicateClash() {
  const queryClient = useQueryClient();
  const [clash, setClash] = useState<Clash | null>(null);
  const [checking, setChecking] = useState(false);

  const explain = async (error: ApiError) => {
    setChecking(true);
    const fresh = await reloadProjectTypes(queryClient).catch(() => undefined);
    setClash({
      message: projectTypeErrorText(error, fresh),
      restoreType: archivedDuplicateType(error, fresh),
      restoreGroup: archivedDuplicateGroup(error, fresh),
    });
    setChecking(false);
  };

  /** For RunOptions.onError: true when the error is a duplicate, now shown in the form. */
  const claim = (error: unknown): boolean => {
    if (!(error instanceof ApiError) || error.code !== ErrorCodes.PROJECT_TYPE_DUPLICATE) {
      return false;
    }
    void explain(error);
    return true;
  };

  return { clash, checking, claim, clear: () => setClash(null) };
}
