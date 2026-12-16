import { describe, expect, it } from 'vitest';

import type { AdminVerificationView } from '@/shared';

import { groupByApplicant, groupRowSpans } from './grouping';

const row = (id: string, userId: string) =>
  ({ id, applicant: { userId } }) as unknown as AdminVerificationView;

describe('groupByApplicant', () => {
  it("keeps each applicant's documents together, longest-waiting applicant first", () => {
    const groups = groupByApplicant([
      row('a1', 'producer-a'),
      row('b1', 'talent-b'),
      row('a2', 'producer-a'),
      row('c1', 'producer-c'),
      row('a3', 'producer-a'),
      row('c2', 'producer-c'),
    ]);

    expect(groups.map((g) => [g.key, g.rows.map((r) => r.id)])).toEqual([
      ['producer-a', ['a1', 'a2', 'a3']],
      ['talent-b', ['b1']],
      ['producer-c', ['c1', 'c2']],
    ]);
  });

  it('is empty for an empty queue', () => {
    expect(groupByApplicant([])).toEqual([]);
  });
});

describe('groupRowSpans', () => {
  it("spans the applicant cell over the group's rows", () => {
    const spans = groupRowSpans(groupByApplicant([row('a1', 'a'), row('b1', 'b'), row('a2', 'a')]));
    expect(Object.fromEntries(spans)).toEqual({ a1: 2, a2: 0, b1: 1 });
  });
});
