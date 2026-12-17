import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { AdminProjectReReview } from '@/shared';
import { PROJECT_TYPE_TAXONOMY_SEED as SEED } from '@/shared/taxonomy/project-type-seed';

import { ReReviewCard } from './ReReviewCard';

const REVIEW: AdminProjectReReview = {
  edited: true,
  lastApprovedAt: '2026-12-01T10:00:00.000Z',
  changes: [
    { field: 'title', before: 'Crossroads', after: 'Crossroads II' },
    { field: 'type', before: 'FILM', after: 'SHORT_FILM' },
    { field: 'typeKey', before: 'FILM', after: 'SHORT_FILM' },
  ],
};

const rowOf = (field: string) => screen.getByText(field, { selector: 'td' }).closest('tr')!;

describe('<ReReviewCard>', () => {
  it('names a type change by its labels from the project type list', () => {
    render(<ReReviewCard review={REVIEW} projectTypes={SEED} />);

    const row = within(rowOf('Type'));
    expect(row.getByTestId('review-before')).toHaveTextContent('Feature film');
    expect(row.getByTestId('review-after')).toHaveTextContent('Short film');
    expect(row.getByText('SHORT_FILM')).toBeInTheDocument();
  });

  it('shows the legacy type older apps read under its own name', () => {
    render(<ReReviewCard review={REVIEW} projectTypes={SEED} />);

    const row = within(rowOf('Legacy type (older apps)'));
    expect(row.getByTestId('review-before')).toHaveTextContent('Film');
    expect(row.getByTestId('review-after')).toHaveTextContent('Short film');
  });

  it('shows the stored key, humanized, for a type the list lacks or while it loads', () => {
    render(
      <ReReviewCard
        review={{
          ...REVIEW,
          changes: [{ field: 'typeKey', before: null, after: 'STAGE_PLAY' }],
        }}
        projectTypes={undefined}
      />,
    );

    const row = within(rowOf('Type'));
    expect(row.getByTestId('review-before')).toHaveTextContent('—');
    expect(row.getByTestId('review-after')).toHaveTextContent('Stage play');
  });

  it('leaves other fields as the server names them', () => {
    render(<ReReviewCard review={REVIEW} projectTypes={SEED} />);

    const row = within(rowOf('title'));
    expect(row.getByTestId('review-after')).toHaveTextContent('Crossroads II');
  });
});
