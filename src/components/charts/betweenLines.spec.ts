import { describe, expect, it } from 'vitest';

import { curveMonotoneX, line } from 'd3-shape';

import { monotoneAt, monotoneTangents, splitBetween, splitBetweenSmooth } from './betweenLines';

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

/** Midpoints of every cubic in a d3 path (x controls sit at thirds, so u = 0.5 is x + 0.5). */
function d3Midpoints(values: number[]): Array<{ x: number; y: number }> {
  const path = line<number>()
    .x((_, i) => i)
    .y((v) => v)
    .curve(curveMonotoneX)(values) as string;
  const cubics = [...path.matchAll(/C([^C]+)/g)].map((m) => m[1].split(/[ ,]/).map(Number));
  let start = { x: 0, y: values[0] };
  return cubics.map(([x1, y1, x2, y2, x, y]) => {
    const mid = {
      x: 0.125 * start.x + 0.375 * x1 + 0.375 * x2 + 0.125 * x,
      y: 0.125 * start.y + 0.375 * y1 + 0.375 * y2 + 0.125 * y,
    };
    start = { x, y };
    return mid;
  });
}

describe('monotone curve (matches d3 curveMonotoneX)', () => {
  it.each([[[3, 8, 2, 9, 9, 1, 4]], [[0, 0, 5, 5, 0]], [[10, 20, 30, 25, 26, 80, 79, 0, 12, 12]]])(
    'evaluates the same curve as d3 for %j',
    (values) => {
      const tangents = monotoneTangents(values);
      for (const mid of d3Midpoints(values)) {
        // d3's path text rounds coordinates, hence 3 decimals.
        expect(monotoneAt(values, tangents, mid.x)).toBeCloseTo(mid.y, 3);
      }
    },
  );

  it('passes through every point and never overshoots a flat or monotone run', () => {
    const values = [0, 10, 10, 20];
    const t = monotoneTangents(values);
    values.forEach((v, i) => expect(monotoneAt(values, t, i)).toBe(v));
    for (let x = 1; x <= 2; x += 0.1) expect(monotoneAt(values, t, x)).toBeCloseTo(10, 9);
  });

  it('is a straight line for two points', () => {
    const t = monotoneTangents([0, 4]);
    expect(monotoneAt([0, 4], t, 0.25)).toBeCloseTo(1);
  });
});

describe('splitBetweenSmooth', () => {
  it('finds mirror-image crossings for mirror-image series', () => {
    // a(u) = -2u³ + 6u on the first bucket (end tangent 6, peak tangent 0)
    // meets b = 4 - a where a = 2: u ≈ 0.3473.
    const segments = splitBetweenSmooth([0, 4, 0], [4, 0, 4], 48);
    expect(segments.map((s) => s.upper)).toEqual(['b', 'a', 'b']);
    const first = segments[1].points[0];
    const second = segments[2].points[0];
    expect(first.x).toBeCloseTo(0.3473, 3);
    expect(first.a).toBeCloseTo(2, 2);
    expect(second.x).toBeCloseTo(2 - first.x, 6);
  });

  it('puts crossing points on both curves', () => {
    const a = [5, 30, 12, 40, 8];
    const b = [20, 10, 25, 15, 30];
    const ta = monotoneTangents(a);
    const tb = monotoneTangents(b);
    const segments = splitBetweenSmooth(a, b, 24);
    expect(segments.length).toBeGreaterThan(2);
    for (const segment of segments.slice(1)) {
      const crossing = segment.points[0];
      expect(Math.abs(monotoneAt(a, ta, crossing.x) - crossing.a)).toBeLessThan(0.05);
      expect(Math.abs(monotoneAt(b, tb, crossing.x) - crossing.b)).toBeLessThan(0.05);
    }
  });

  it('keeps bucket ends in index units', () => {
    const [only] = splitBetweenSmooth([5, 6, 7], [1, 2, 3]);
    expect(only.points[0].x).toBe(0);
    expect(only.points.at(-1)?.x).toBe(2);
  });
});
