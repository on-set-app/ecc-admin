import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LEVEL_SCALE_LABELS } from '@/lib/skillTaxonomy';
import { SkillLevelScaleValues } from '@/shared/taxonomy/skill-taxonomy';

import { LevelChangeNotice } from './LevelChangeNotice';

describe('<LevelChangeNotice>', () => {
  it.each(SkillLevelScaleValues)(
    'says only the level on the old %s scale goes, never the skill',
    (from) => {
      render(<LevelChangeNotice from={from} to={null} leveledPicks={0} usageState="loading" />);

      const name = LEVEL_SCALE_LABELS[from];
      expect(
        screen.getByText(
          `Talent keep these skills. Only the level they picked on the old scale (${name}) is removed.`,
        ),
      ).toBeInTheDocument();
      // The old copy read as if the skill went: "only the driving licence they picked is removed".
      expect(screen.queryByText(new RegExp(`the ${name} they picked`, 'i'))).toBeNull();
    },
  );

  it('counts the levels a change clears once usage is known', () => {
    render(<LevelChangeNotice from="LICENCE" to="PRO" leveledPicks={2} usageState="ready" />);

    expect(screen.getByText('2 stored levels will be cleared')).toBeInTheDocument();
    expect(screen.getByText(/old scale \(Driving licence\)/)).toBeInTheDocument();
  });

  it('says nothing when the scale stays', () => {
    const { container } = render(
      <LevelChangeNotice from="BACKGROUND" to="BACKGROUND" leveledPicks={5} usageState="ready" />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
