import { describe, expect, it } from 'vitest';

import { mixHex, sequentialColor, textOn } from './colorScale';

const colors = { empty: '#eeedea', low: '#121212', high: '#e8a33d' };

describe('sequentialColor', () => {
  it('uses the empty colour for zero and the ends of the ramp for min/max', () => {
    expect(sequentialColor(0, 10, colors)).toBe('#eeedea');
    expect(sequentialColor(10, 10, colors)).toBe('rgb(232, 163, 61)');
    expect(sequentialColor(3, 0, colors)).toBe('#eeedea');
  });

  it('gets warmer as the value rises', () => {
    const red = (c: string) => Number(/rgb\((\d+)/.exec(c)?.[1]);
    expect(red(sequentialColor(1, 100, colors))).toBeLessThan(
      red(sequentialColor(50, 100, colors)),
    );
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
    expect(mixHex('#121212', '#e8a33d', 1)).toBe('#e8a33d');
    expect(mixHex('var(--x)', '#e8a33d', 0.5)).toBe('#e8a33d');
  });
});
