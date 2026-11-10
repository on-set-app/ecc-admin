import { describe, expect, it } from 'vitest';

import { buildSegments } from './segments';

describe('buildSegments', () => {
  it('orders overdue, then at risk, then the rest', () => {
    expect(buildSegments({ open: 5, overdue: 1, atRisk: 2 })).toEqual({
      tones: ['overdue', 'atRisk', 'atRisk', 'rest', 'rest'],
      extra: 0,
    });
  });

  it('caps at 12 pills and reports the remainder', () => {
    const layout = buildSegments({ open: 20, overdue: 3, atRisk: 0 });
    expect(layout.tones).toHaveLength(12);
    expect(layout.tones.slice(0, 3)).toEqual(['overdue', 'overdue', 'overdue']);
    expect(layout.extra).toBe(8);
  });

  it('keeps the most urgent pills when the cap cuts in', () => {
    const layout = buildSegments({ open: 30, overdue: 14, atRisk: 4 }, 12);
    expect(layout.tones.every((t) => t === 'overdue')).toBe(true);
    expect(layout.extra).toBe(18);
  });

  it('never shows more segments than open items, even with inconsistent input', () => {
    expect(buildSegments({ open: 2, overdue: 5, atRisk: 3 })).toEqual({
      tones: ['overdue', 'overdue'],
      extra: 0,
    });
  });

  it('handles an empty queue and junk numbers', () => {
    expect(buildSegments({ open: 0, overdue: 0, atRisk: 0 })).toEqual({ tones: [], extra: 0 });
    expect(buildSegments({ open: Number.NaN, overdue: -1, atRisk: 2 })).toEqual({
      tones: [],
      extra: 0,
    });
  });
});
