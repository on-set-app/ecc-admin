import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { playCue, SoundCues } from '@/lib/sound';

import { METRICS_QUERY_KEYS } from './metrics';

export const DecisionCues = {
  /** Approvals. */
  CONFIRM: SoundCues.CONFIRM,
  /** Rejections and resolutions. */
  DISMISS: SoundCues.DISMISS,
} as const satisfies Record<string, string>;
export type DecisionCue = (typeof DecisionCues)[keyof typeof DecisionCues];

/**
 * After an admin decision lands: play its cue and refresh the Control Room
 * counts, so the sidebar badges and Command Center never disagree with the
 * queue the operator just worked.
 */
export function useDecisionFeedback(): (cue: DecisionCue) => void {
  const queryClient = useQueryClient();
  return useCallback(
    (cue: DecisionCue) => {
      playCue(cue);
      void queryClient.invalidateQueries({ queryKey: METRICS_QUERY_KEYS.all });
    },
    [queryClient],
  );
}
