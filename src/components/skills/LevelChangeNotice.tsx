'use client';

import { Alert } from 'antd';

import { LEVEL_SCALE_LABELS, levelsClearedByScaleChange } from '@/lib/skillTaxonomy';
import type { SkillLevelScale } from '@/shared/taxonomy/skills';

import type { UsageState } from './SkillsContext';

interface LevelChangeNoticeProps {
  from: SkillLevelScale | null;
  to: SkillLevelScale | null;
  leveledPicks: number;
  usageState: UsageState;
}

/**
 * Before a scale change (or a move into a section with another scale) clears
 * stored proficiency levels: how many, when the usage counts are known.
 */
export function LevelChangeNotice({ from, to, leveledPicks, usageState }: LevelChangeNoticeProps) {
  if (from === null || from === to) return null;
  // Name the scale in brackets, never as the thing removed: "only the driving
  // licence they picked is removed" read as if the skill itself went.
  const description = `Talent keep these skills. Only the level they picked on the old scale (${LEVEL_SCALE_LABELS[from]}) is removed.`;
  if (usageState !== 'ready') {
    return (
      <Alert
        type="warning"
        showIcon
        title="Stored levels on the old scale will be cleared"
        description={description}
      />
    );
  }
  const cleared = levelsClearedByScaleChange(from, to, leveledPicks);
  if (cleared === 0) {
    return (
      <Alert
        type="info"
        showIcon
        title="No talent has picked a level here, so nothing is cleared."
      />
    );
  }
  return (
    <Alert
      type="warning"
      showIcon
      title={`${cleared} stored level${cleared === 1 ? '' : 's'} will be cleared`}
      description={description}
    />
  );
}
