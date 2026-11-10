import { describe, expect, it } from 'vitest';

import { ON_SET_PALETTE } from '@/theme/antdTheme';

import {
  fromOklch,
  mixHex,
  oklchMix,
  rampStops,
  sequentialColor,
  textOn,
  toOklch,
} from './colorScale';

const light = ON_SET_PALETTE.light;
const dark = ON_SET_PALETTE.dark;
const mapRamp = (p: typeof light) => ({ empty: p.surface, low: p.chip, high: p.accent });

describe('OKLCH conversion', () => {
  it('round-trips token colours', () => {
    for (const hex of ['#e8a33d', '#eeedea', '#232326', '#f0b23e', '#121212', '#ffffff']) {
      expect(fromOklch(toOklch(hex)!)).toBe(hex);
    }
  });

  it('reads amber as a warm, saturated hue and chip as neutral', () => {
    const amber = toOklch(light.accent)!;
    expect(amber.h).toBeGreaterThan(55);
    expect(amber.h).toBeLessThan(85);
    expect(amber.c).toBeGreaterThan(0.1);
    expect(toOklch(light.chip)!.c).toBeLessThan(0.02);
  });
});

describe('sequentialColor (hex map: chip → accent)', () => {
  it('keeps zero as the empty colour and hits the exact ends', () => {
    expect(sequentialColor(0, 10, mapRamp(light))).toBe(light.surface);
    expect(sequentialColor(10, 10, mapRamp(light))).toBe(light.accent.toLowerCase());
    expect(sequentialColor(3, 0, mapRamp(light))).toBe(light.surface);
  });

  it.each([
    ['light', light],
    ['dark', dark],
  ])('stays on the amber hue with rising chroma in %s (no muddy midtones)', (_, palette) => {
    const accent = toOklch(palette.accent)!;
    const stops = [0.1, 0.25, 0.5, 0.75].map((t) =>
      toOklch(oklchMix(palette.chip, palette.accent, t))!,
    );
    for (const stop of stops) expect(Math.abs(stop.h - accent.h)).toBeLessThan(8);
    const chromas = stops.map((s) => s.c);
    expect([...chromas].sort((a, b) => a - b)).toEqual(chromas);
  });

  it('gets more intense as the value rises', () => {
    const c = (v: number) => toOklch(sequentialColor(v, 100, mapRamp(light)))!.c;
    expect(c(1)).toBeLessThan(c(50));
    expect(c(50)).toBeLessThan(c(100));
  });

  it('gives legend stops from low to high', () => {
    const stops = rampStops(light.chip, light.accent);
    expect(stops).toHaveLength(5);
    expect(stops[0]).toBe(light.chip.toLowerCase());
    expect(stops[4]).toBe(light.accent.toLowerCase());
  });
});

describe('textOn', () => {
  it('picks dark text on light fills and light text on dark fills', () => {
    expect(textOn('#E8A33D')).toBe('#121212');
    expect(textOn('#121212')).toBe('#FFFFFF');
    expect(textOn('rgb(240, 240, 240)')).toBe('#121212');
    expect(textOn('not-a-colour')).toBe('#121212');
  });
});

describe('mixHex', () => {
  it('blends between two colours', () => {
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mixHex('#121212', '#e8a33d', 0)).toBe('#121212');
    expect(mixHex('var(--x)', '#e8a33d', 0.5)).toBe('#e8a33d');
  });
});
