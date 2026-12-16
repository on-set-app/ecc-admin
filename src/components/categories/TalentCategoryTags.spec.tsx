import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { TalentCategoryTags } from './TalentCategoryTags';

describe('<TalentCategoryTags>', () => {
  it('shows the shared labels in picker order, with the blurb on hover', () => {
    render(<TalentCategoryTags values={['MODEL', 'VOICE_OVER', 'BEAUTY_MODEL']} />);

    const tags = screen.getAllByTestId('talent-category');
    expect(tags.map((t) => t.textContent)).toEqual([
      'Beauty Modeling',
      'Voice acting',
      'Modeling (any type)',
    ]);
    expect(tags[2]).toHaveAttribute('title', 'Modeling, kind not chosen yet');
  });

  it('shows an unknown value humanized, without a blurb', () => {
    render(<TalentCategoryTags values={['STUNT_DOUBLE']} />);

    const tag = screen.getByTestId('talent-category');
    expect(tag).toHaveTextContent('Stunt double');
    expect(tag).not.toHaveAttribute('title');
  });

  it('shows a dash when there are none', () => {
    render(<TalentCategoryTags values={[]} />);

    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.queryByTestId('talent-category')).not.toBeInTheDocument();
  });
});
