import { describe, expect, it } from 'vitest';

import { xAxisLabelIndices } from './trendParts';

describe('xAxisLabelIndices', () => {
  it('fits labels to the width and always keeps the last bucket', () => {
    expect(xAxisLabelIndices(30, 1050)).toEqual([0, 5, 10, 15, 20, 25, 29]);
    // Mobile: two or three labels, never colliding.
    const narrow = xAxisLabelIndices(30, 250);
    expect(narrow.length).toBeLessThanOrEqual(3);
    expect(narrow.at(-1)).toBe(29);
  });

  it('drops a label that would crowd the last one', () => {
    // 3 labels fit → step 5; index 10 sits 2 buckets from the last (12), so it goes.
    expect(xAxisLabelIndices(13, 300)).toEqual([0, 5, 12]);
  });

  it('labels every bucket when there is room', () => {
    expect(xAxisLabelIndices(7, 1000)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});
