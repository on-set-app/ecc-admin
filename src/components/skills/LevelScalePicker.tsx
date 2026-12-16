'use client';

import { Radio, Space, Typography } from 'antd';

import type { LevelScaleChoice } from '@/lib/skillTaxonomy';
import type { SkillLevelScale } from '@/shared/taxonomy/skills';

import { Ar } from './Controls';

/** Radio values can't be null; this stands for "no level scale". */
export const NO_LEVELS = 'NONE';
export type LevelChoice = SkillLevelScale | typeof NO_LEVELS;

export const toScale = (choice: LevelChoice): SkillLevelScale | null =>
  choice === NO_LEVELS ? null : choice;

interface LevelScalePickerProps {
  choices: readonly LevelScaleChoice[];
  /** Set by the surrounding Form.Item. */
  value?: LevelChoice;
  onChange?: (value: LevelChoice) => void;
}

/**
 * A section's level scale: none, or one of the shared scales with its rungs
 * (lowest first), each as the English label and the stored Arabic value.
 */
export function LevelScalePicker({ choices, value, onChange }: LevelScalePickerProps) {
  return (
    <Radio.Group
      aria-label="Level scale"
      value={value}
      onChange={(event) => onChange?.(event.target.value as LevelChoice)}
    >
      <Space orientation="vertical" size="small">
        {choices.map((choice) => (
          <Radio key={choice.key ?? NO_LEVELS} value={choice.key ?? NO_LEVELS}>
            <strong>{choice.name}</strong>
            {choice.levels.length === 0 ? (
              <Typography.Text type="secondary" className="block text-xs">
                Talent pick these skills without a level.
              </Typography.Text>
            ) : (
              <ol
                className="m-0 flex list-none flex-wrap gap-x-3 p-0 text-xs"
                data-testid={`level-scale-${choice.key}`}
              >
                {choice.levels.map((level) => (
                  <li key={level.value}>
                    {level.label.en}
                    <Ar className="ms-1 text-secondary">{level.value}</Ar>
                  </li>
                ))}
              </ol>
            )}
          </Radio>
        ))}
      </Space>
    </Radio.Group>
  );
}
