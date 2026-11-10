import { describe, expect, it } from 'vitest';

import {
  conversionPct,
  formatBucketLabel,
  formatHours,
  formatPct,
  formatRatio,
  intensity,
  parseRange,
} from './metricsFormat';

describe('parseRange', () => {
  it('accepts the four ranges and defaults to 30d', () => {
    expect(parseRange('7d')).toBe('7d');
    expect(parseRange('12m')).toBe('12m');
    expect(parseRange(null)).toBe('30d');
    expect(parseRange('1y')).toBe('30d');
  });
});

describe('formatBucketLabel', () => {
  it('labels day and week buckets by day, month buckets by month', () => {
    expect(formatBucketLabel('2026-11-03', 'day')).toBe('3 NOV');
    expect(formatBucketLabel('2026-10-31', 'week')).toBe('31 OCT');
    expect(formatBucketLabel('2026-11-01', 'month')).toBe('NOV');
    expect(formatBucketLabel('2027-01-01', 'month')).toBe('JAN 27');
  });

  it('passes through anything unexpected', () => {
    expect(formatBucketLabel('nope', 'day')).toBe('nope');
  });
});

describe('formatHours', () => {
  it('scales from minutes to days', () => {
    expect(formatHours(0.25)).toBe('15M');
    expect(formatHours(0.001)).toBe('1M');
    expect(formatHours(5.46)).toBe('5.5H');
    expect(formatHours(3)).toBe('3H');
    expect(formatHours(26.4)).toBe('26H');
    expect(formatHours(80)).toBe('3.3D');
    expect(formatHours(null)).toBe('—');
  });
});

describe('percentages and ratios', () => {
  it('formats whole percents and ratios, dash for missing', () => {
    expect(formatPct(63.6)).toBe('64%');
    expect(formatPct(null)).toBe('—');
    expect(formatRatio(4.25)).toBe('4.3');
    expect(formatRatio(null)).toBe('—');
  });

  it('computes step conversion and refuses an empty earlier step', () => {
    expect(conversionPct(200, 50)).toBe(25);
    expect(conversionPct(0, 5)).toBeNull();
  });
});

describe('intensity', () => {
  it('maps to 0–1 with a square-root curve', () => {
    expect(intensity(0, 10)).toBe(0);
    expect(intensity(10, 10)).toBe(1);
    expect(intensity(25, 100)).toBe(0.5);
    expect(intensity(5, 0)).toBe(0);
    expect(intensity(20, 10)).toBe(1);
  });
});
