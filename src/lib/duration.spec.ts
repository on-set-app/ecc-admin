import { describe, expect, it } from 'vitest';

import { formatAge, formatDuration, formatHourTick } from './duration';

describe('formatDuration', () => {
  it('uses explicit units from minutes to days', () => {
    expect(formatDuration(0.001)).toBe('<1 min');
    expect(formatDuration(0.2)).toBe('12 min');
    expect(formatDuration(1)).toBe('1 h');
    expect(formatDuration(5.44)).toBe('5.4 h');
    expect(formatDuration(26.4)).toBe('26 h');
    expect(formatDuration(80)).toBe('3.3 d');
    expect(formatDuration(24 * 12.4)).toBe('12 d');
  });

  it('never reads like a count (no bare "1M")', () => {
    for (const hours of [0.0001, 0.02, 0.9, 3, 30, 300]) {
      expect(formatDuration(hours)).toMatch(/(min|h|d)$/);
    }
  });

  it('dashes missing values', () => {
    expect(formatDuration(null)).toBe('—');
    expect(formatDuration(Number.NaN)).toBe('—');
    expect(formatDuration(-1)).toBe('—');
  });
});

describe('formatAge', () => {
  const NOW = Date.parse('2026-11-10T10:00:00Z');
  const ago = (ms: number) => new Date(NOW - ms).toISOString();
  const MIN = 60_000;
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;

  it('reads whole units with explicit names', () => {
    expect(formatAge(ago(20_000), NOW)).toBe('now');
    expect(formatAge(ago(12 * MIN), NOW)).toBe('12 min');
    expect(formatAge(ago(31 * HOUR), NOW)).toBe('31 h');
    expect(formatAge(ago(3 * DAY), NOW)).toBe('3 d');
    expect(formatAge(ago(15 * DAY), NOW)).toBe('2 w');
  });

  it('is safe with clock skew and junk', () => {
    expect(formatAge(new Date(NOW + HOUR).toISOString(), NOW)).toBe('now');
    expect(formatAge('not a date', NOW)).toBe('—');
  });
});

describe('formatHourTick', () => {
  it('labels axis hours', () => {
    expect(formatHourTick(24)).toBe('24 h');
  });
});
