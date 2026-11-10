import { intensity } from '@/lib/metricsFormat';

// =============================================================================
// Colour ramps for charts, interpolated in OKLCH so midtones stay clean (no
// muddy tan between a neutral and amber). Colours must be real hex values,
// not CSS variables: take them from useChartTheme().
// =============================================================================

export interface Oklch {
  l: number;
  c: number;
  /** Degrees, 0–360. */
  h: number;
}

/** Below this chroma a colour is effectively neutral and has no real hue. */
const ACHROMATIC = 0.02;

/** Interpolate two colours in OKLCH (shortest hue path); t in 0–1. Returns #rrggbb. */
export function oklchMix(from: string, to: string, t: number): string {
  if (t <= 0) return normalizeHex(from);
  if (t >= 1) return normalizeHex(to);
  const a = toOklch(from);
  const b = toOklch(to);
  if (!a || !b) return normalizeHex(t < 0.5 ? from : to);
  // A neutral end borrows the other end's hue, so the ramp is single-hue.
  const ha = a.c < ACHROMATIC ? b.h : a.h;
  const hb = b.c < ACHROMATIC ? ha : b.h;
  let dh = hb - ha;
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  return fromOklch({
    l: a.l + (b.l - a.l) * t,
    c: a.c + (b.c - a.c) * t,
    h: (ha + dh * t + 360) % 360,
  });
}

export interface SequentialColors {
  /** Zero values. */
  empty: string;
  /** The smallest non-zero value. */
  low: string;
  /** The maximum. */
  high: string;
}

/**
 * Sequential colour for a value: `empty` for zero, then an OKLCH ramp from
 * `low` to `high` on a square-root intensity (see `intensity`).
 */
export function sequentialColor(value: number, max: number, colors: SequentialColors): string {
  const t = intensity(value, max);
  if (t === 0) return colors.empty;
  return oklchMix(colors.low, colors.high, t);
}

/** Evenly spaced stops of a ramp, for legends (CSS gradients mix in sRGB). */
export function rampStops(low: string, high: string, count = 5): string[] {
  return Array.from({ length: count }, (_, i) => oklchMix(low, high, i / (count - 1)));
}

// --- sRGB ⇄ OKLab ⇄ OKLCH (Björn Ottosson's matrices) ------------------------

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function toOklch(color: string): Oklch | null {
  const rgb = parseColor(color);
  if (!rgb) return null;
  const [r, g, b] = rgb.map((v) => toLinear(v / 255));
  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;
  const h = (Math.atan2(B, A) * 180) / Math.PI;
  return { l: L, c: Math.hypot(A, B), h: h < 0 ? h + 360 : h };
}

export function fromOklch({ l, c, h }: Oklch): string {
  const rad = (h * Math.PI) / 180;
  const A = c * Math.cos(rad);
  const B = c * Math.sin(rad);
  const l_ = (l + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m_ = (l - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s_ = (l - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const rgb = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ].map((v) => Math.round(Math.min(1, Math.max(0, toGamma(v))) * 255));
  return `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function normalizeHex(color: string): string {
  const rgb = parseColor(color);
  return rgb ? `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}` : color;
}

/** Readable text colour on a filled cell (WCAG relative luminance). */
export function textOn(fill: string, dark = '#121212', light = '#FFFFFF'): string {
  const rgb = parseColor(fill);
  if (!rgb) return dark;
  const [r, g, b] = rgb.map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.36 ? dark : light;
}

function parseColor(color: string): [number, number, number] | null {
  const hex = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgb = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/i.exec(color.trim());
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : null;
}

/** Blend two #rrggbb colours; `t` is the share of `b` (0–1). */
export function mixHex(a: string, b: string, t: number): string {
  const pa = parseColor(a);
  const pb = parseColor(b);
  if (!pa || !pb) return b;
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
