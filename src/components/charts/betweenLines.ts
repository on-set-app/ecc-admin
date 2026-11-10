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

// ---------------------------------------------------------------------------
// Smooth lines: d3's curveMonotoneX, reproduced as an evaluator so the hatched
// area can follow the exact curve the lines are drawn with. For evenly spaced
// x (bucket indices) each segment is the cubic Hermite with d3's tangents
// (Steffen's method). Monotone interpolation commutes with axis scaling, so
// evaluating in data space matches the pixel-space path.
// ---------------------------------------------------------------------------

/** d3's sign(): zero counts as positive. */
const d3Sign = (x: number): -1 | 1 => (x < 0 ? -1 : 1);

/** Tangent at every point, exactly as d3-shape's curveMonotoneX computes it. */
export function monotoneTangents(values: readonly number[]): number[] {
  const n = values.length;
  if (n < 2) return values.map(() => 0);
  if (n === 2) {
    const slope = values[1] - values[0];
    return [slope, slope];
  }
  const t = Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i += 1) {
    const s0 = values[i] - values[i - 1];
    const s1 = values[i + 1] - values[i];
    const p = (s0 + s1) / 2;
    t[i] = (d3Sign(s0) + d3Sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p)) || 0;
  }
  t[0] = (3 * (values[1] - values[0]) - t[1]) / 2;
  t[n - 1] = (3 * (values[n - 1] - values[n - 2]) - t[n - 2]) / 2;
  return t;
}

/** Evaluate the monotone curve through `values` (x = index) at any x in range. */
export function monotoneAt(
  values: readonly number[],
  tangents: readonly number[],
  x: number,
): number {
  const n = values.length;
  if (n === 0) return 0;
  if (n === 1 || x <= 0) return values[0];
  if (x >= n - 1) return values[n - 1];
  const i = Math.floor(x);
  const u = x - i;
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * values[i] +
    (u3 - 2 * u2 + u) * tangents[i] +
    (-2 * u3 + 3 * u2) * values[i + 1] +
    (u3 - u2) * tangents[i + 1]
  );
}

/** Samples per bucket for the smooth area: sub-pixel at chart widths. */
export const SMOOTH_SAMPLES_PER_STEP = 12;

/**
 * splitBetween on the monotone curves of `a` and `b`, sampled densely; point
 * x values are back in bucket-index units. Crossings land on the curves to
 * within the sampling error (sub-pixel).
 */
export function splitBetweenSmooth(
  a: readonly number[],
  b: readonly number[],
  samplesPerStep = SMOOTH_SAMPLES_PER_STEP,
): BetweenSegment[] {
  const n = Math.min(a.length, b.length);
  if (n < 2) return splitBetween(a.slice(0, n), b.slice(0, n));
  const ta = monotoneTangents(a.slice(0, n));
  const tb = monotoneTangents(b.slice(0, n));
  const count = (n - 1) * samplesPerStep + 1;
  const xs = Array.from({ length: count }, (_, j) => j / samplesPerStep);
  const sa = xs.map((x) => monotoneAt(a, ta, x));
  const sb = xs.map((x) => monotoneAt(b, tb, x));
  return splitBetween(sa, sb).map((segment) => ({
    upper: segment.upper,
    points: segment.points.map((p) => ({ ...p, x: p.x / samplesPerStep })),
  }));
}
