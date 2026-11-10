import { describe, expect, it } from 'vitest';

import { formatEgp, kpiDelta } from './kpi';

describe('kpiDelta', () => {
  it('reports growth and dips as whole percents', () => {
    expect(kpiDelta(112, 100)).toEqual({ direction: 'up', pct: 12, label: '+12%' });
    expect(kpiDelta(92, 100)).toEqual({ direction: 'down', pct: -8, label: '−8%' });
  });

  it('treats a rounding-level change as flat', () => {
    expect(kpiDelta(1001, 1000)).toEqual({ direction: 'flat', pct: 0, label: '0%' });
  });

  it('has no percentage against an empty previous period', () => {
    expect(kpiDelta(5, 0)).toEqual({ direction: 'new', pct: null, label: 'New' });
    expect(kpiDelta(0, 0)).toEqual({ direction: 'flat', pct: 0, label: '0%' });
  });
});

describe('formatEgp', () => {
  it('keeps small amounts exact and compacts large ones', () => {
    expect(formatEgp(8400)).toBe('EGP 8,400');
    expect(formatEgp(1_240_000)).toBe('EGP 1.2M');
    expect(formatEgp(0)).toBe('EGP 0');
  });
});
