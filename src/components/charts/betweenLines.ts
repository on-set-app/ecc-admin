// Splits the area between two series into runs where the same series is on
// top, inserting the exact crossing point (linear interpolation) wherever the
// lines cross. Each run is drawn as one hatched area whose colour follows the
// series on top. Lines must be drawn with a linear curve for the areas to meet
// them exactly.

export interface BetweenPoint {
  /** Fractional index along the series (crossings fall between buckets). */
  x: number;
  a: number;
  b: number;
}

export type Upper = 'a' | 'b';

export interface BetweenSegment {
  upper: Upper;
  points: BetweenPoint[];
}

const signOf = (p: BetweenPoint): -1 | 0 | 1 => (p.a > p.b ? 1 : p.a < p.b ? -1 : 0);
/** A run with no difference at all (identical series) counts as `a` on top. */
const upperOf = (sign: -1 | 0 | 1): Upper => (sign === -1 ? 'b' : 'a');

export function splitBetween(a: readonly number[], b: readonly number[]): BetweenSegment[] {
  const n = Math.min(a.length, b.length);
  if (n === 0) return [];

  const segments: BetweenSegment[] = [];
  let points: BetweenPoint[] = [{ x: 0, a: a[0], b: b[0] }];
  let sign = signOf(points[0]);

  const close = (nextStart: BetweenPoint) => {
    segments.push({ upper: upperOf(sign), points });
    points = [nextStart];
  };

  for (let i = 1; i < n; i += 1) {
    const prev: BetweenPoint = { x: i - 1, a: a[i - 1], b: b[i - 1] };
    const curr: BetweenPoint = { x: i, a: a[i], b: b[i] };
    const s = signOf(curr);

    if (s === 0 || sign === 0 || s === sign) {
      // Same side, touching, or the run had no side yet: extend it.
      points.push(curr);
      if (sign === 0 && s !== 0) sign = s;
      continue;
    }

    // The upper series changes between prev and curr.
    const prevSign = signOf(prev);
    if (prevSign === 0) {
      // They touched exactly at prev: split there.
      close(prev);
    } else {
      const d0 = prev.a - prev.b;
      const d1 = curr.a - curr.b;
      const t = d0 / (d0 - d1);
      const value = prev.a + t * (curr.a - prev.a);
      const crossing: BetweenPoint = { x: prev.x + t, a: value, b: value };
      points.push(crossing);
      close(crossing);
    }
    points.push(curr);
    sign = s;
  }

  segments.push({ upper: upperOf(sign), points });
  return segments;
}
