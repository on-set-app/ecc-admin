import { describe, expect, it } from 'vitest';

import { splitBetween } from './betweenLines';

describe('splitBetween', () => {
  it('returns nothing for empty series', () => {
    expect(splitBetween([], [])).toEqual([]);
  });

  it('keeps one segment when the same line stays on top', () => {
    const segments = splitBetween([5, 6, 7], [1, 2, 3]);
    expect(segments).toHaveLength(1);
    expect(segments[0].upper).toBe('a');
    expect(segments[0].points.map((p) => p.x)).toEqual([0, 1, 2]);
  });

  it('inserts the exact crossing point and flips the upper series', () => {
    // a: 0 → 4, b: 4 → 0 cross at x = 0.5, value 2.
    const segments = splitBetween([0, 4], [4, 0]);
    expect(segments.map((s) => s.upper)).toEqual(['b', 'a']);
    const crossing = segments[0].points.at(-1);
    expect(crossing).toEqual({ x: 0.5, a: 2, b: 2 });
    expect(segments[1].points[0]).toEqual(crossing);
    expect(segments[1].points.at(-1)).toEqual({ x: 1, a: 4, b: 0 });
  });

  it('finds an off-centre crossing', () => {
    // d0 = 1 - 7 = -6, d1 = 9 - 3 = 6 → t = 0.5; a at t: 1 + 0.5 * 8 = 5.
    const [first] = splitBetween([1, 9], [7, 3]);
    expect(first.points.at(-1)).toEqual({ x: 0.5, a: 5, b: 5 });
    // d0 = 2 - 8 = -6, d1 = 5 - 3 = 2 → t = 0.75; a = 2 + 0.75 * 3 = 4.25.
    const [, second] = splitBetween([2, 5], [8, 3]);
    expect(second.points[0]).toEqual({ x: 0.75, a: 4.25, b: 4.25 });
  });

  it('handles several crossings', () => {
    const segments = splitBetween([0, 2, 0, 2], [1, 1, 1, 1]);
    expect(segments.map((s) => s.upper)).toEqual(['b', 'a', 'b', 'a']);
    expect(segments.map((s) => s.points[0].x)).toEqual([0, 0.5, 1.5, 2.5]);
  });

  it('splits at a point where the lines touch, without a synthetic crossing', () => {
    const segments = splitBetween([3, 2, 1], [1, 2, 3]);
    expect(segments.map((s) => s.upper)).toEqual(['a', 'b']);
    expect(segments[0].points.map((p) => p.x)).toEqual([0, 1]);
    expect(segments[1].points.map((p) => p.x)).toEqual([1, 2]);
  });

  it('takes its side from the first point that differs', () => {
    const segments = splitBetween([2, 2, 1], [2, 2, 3]);
    expect(segments).toHaveLength(1);
    expect(segments[0].upper).toBe('b');
  });

  it('copes with a single point and mismatched lengths', () => {
    expect(splitBetween([1], [2])).toEqual([{ upper: 'b', points: [{ x: 0, a: 1, b: 2 }] }]);
    expect(splitBetween([1, 2, 3], [0, 0])[0].points).toHaveLength(2);
  });
});
