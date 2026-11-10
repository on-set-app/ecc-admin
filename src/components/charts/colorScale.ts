import { scaleLinear } from '@visx/scale';

import { intensity } from '@/lib/metricsFormat';

/**
 * Sequential colour for a value: `empty` for zero, then a Lab ramp from
 * `low` to `high` on a square-root intensity (see `intensity`). Colours must
 * be real values (hex), not CSS variables — take them from useChartTheme().
 */
export function sequentialColor(
  value: number,
  max: number,
  colors: { empty: string; low: string; high: string },
): string {
  const t = intensity(value, max);
  if (t === 0) return colors.empty;
  const ramp = scaleLinear<string>({
    domain: [0, 1],
    range: [colors.low, colors.high],
    interpolate: 'lab',
  });
  return ramp(t);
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
