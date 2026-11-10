import { describe, expect, it } from 'vitest';

import { EgyptGovernorates } from '@/shared/taxonomy/egypt';

import {
  EGYPT_HEX_LAYOUT,
  HEX_READING_ORDER,
  hexCenter,
  hexDistance,
  hexPoints,
  hexStep,
} from './egyptHexLayout';

describe('EGYPT_HEX_LAYOUT', () => {
  const entries = Object.entries(EGYPT_HEX_LAYOUT);

  it('places every one of the 27 governorates exactly once', () => {
    expect(entries).toHaveLength(27);
    expect(new Set(Object.keys(EGYPT_HEX_LAYOUT))).toEqual(new Set(EgyptGovernorates));
  });

  it('never puts two governorates in the same cell', () => {
    const cells = entries.map(([, c]) => `${c.q},${c.r}`);
    expect(new Set(cells).size).toBe(cells.length);
  });

  it('gives each cell a unique three-letter code', () => {
    const codes = entries.map(([, c]) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes.every((c) => /^[A-Z]{3}$/.test(c))).toBe(true);
  });

  it('keeps rough geography: the coast on top, Aswan at the bottom, Sinai east', () => {
    const y = (g: keyof typeof EGYPT_HEX_LAYOUT) => hexCenter(EGYPT_HEX_LAYOUT[g]).y;
    const x = (g: keyof typeof EGYPT_HEX_LAYOUT) => hexCenter(EGYPT_HEX_LAYOUT[g]).x;
    expect(y('Alexandria')).toBeLessThan(y('Cairo'));
    expect(y('Cairo')).toBeLessThan(y('Aswan'));
    expect(x('North Sinai')).toBeGreaterThan(x('Cairo'));
    expect(x('New Valley')).toBeLessThan(x('Asyut'));
  });
});

describe('hex geometry', () => {
  it('measures axial distance', () => {
    expect(hexDistance({ q: 0, r: 0 }, { q: 0, r: 0 })).toBe(0);
    expect(hexDistance({ q: 0, r: 0 }, { q: 1, r: 0 })).toBe(1);
    expect(hexDistance({ q: 0, r: 0 }, { q: -1, r: 2 })).toBe(2);
  });

  it('draws six corners', () => {
    expect(hexPoints(0, 0, 10).split(' ')).toHaveLength(6);
  });
});

describe('hex keyboard navigation', () => {
  it('reads coast first, west to east', () => {
    expect(HEX_READING_ORDER[0]).toBe('Matrouh');
    expect(HEX_READING_ORDER.slice(0, 3)).toEqual(['Matrouh', 'Alexandria', 'Kafr El Sheikh']);
    expect(HEX_READING_ORDER.at(-1)).toBe('Aswan');
    expect(HEX_READING_ORDER).toHaveLength(27);
  });

  it('moves left/right in reading order and clamps at the ends', () => {
    expect(hexStep('Alexandria', 'ArrowRight')).toBe('Kafr El Sheikh');
    expect(hexStep('Alexandria', 'ArrowLeft')).toBe('Matrouh');
    expect(hexStep('Matrouh', 'ArrowLeft')).toBe('Matrouh');
    expect(hexStep('Aswan', 'ArrowRight')).toBe('Aswan');
  });

  it('moves up/down to the nearest cell in the next row', () => {
    expect(hexStep('Cairo', 'ArrowUp')).toBe('Qalyubia');
    expect(hexStep('Cairo', 'ArrowDown')).toBe('Beni Suef');
    expect(hexStep('Luxor', 'ArrowDown')).toBe('Aswan');
    expect(hexStep('Aswan', 'ArrowDown')).toBe('Aswan');
    expect(hexStep('North Sinai', 'ArrowUp')).toBe('North Sinai');
  });

  it('jumps with Home/End and ignores other keys', () => {
    expect(hexStep('Cairo', 'Home')).toBe('Matrouh');
    expect(hexStep('Cairo', 'End')).toBe('Aswan');
    expect(hexStep('Cairo', 'a')).toBeNull();
  });
});
