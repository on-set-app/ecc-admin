import { describe, expect, it } from 'vitest';

import { formatAge, formatCairoDaySlate, formatCairoTime } from './time';

const NOW = Date.parse('2026-11-10T10:00:00Z');
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe('formatAge', () => {
  it('reads short ages in minutes', () => {
    expect(formatAge(ago(20_000), NOW)).toBe('NOW');
    expect(formatAge(ago(12 * MIN), NOW)).toBe('12M');
  });

  it('keeps hours up to 48 h so SLA breaches read in hours', () => {
    expect(formatAge(ago(5 * HOUR), NOW)).toBe('5H');
    expect(formatAge(ago(26 * HOUR), NOW)).toBe('26H');
    expect(formatAge(ago(47 * HOUR + 59 * MIN), NOW)).toBe('47H');
  });

  it('switches to days, then weeks', () => {
    expect(formatAge(ago(3 * DAY), NOW)).toBe('3D');
    expect(formatAge(ago(15 * DAY), NOW)).toBe('2W');
  });

  it('is safe with clock skew and junk', () => {
    expect(formatAge(new Date(NOW + HOUR).toISOString(), NOW)).toBe('NOW');
    expect(formatAge('not a date', NOW)).toBe('—');
  });
});

describe('Cairo display', () => {
  it('formats the live-pill clock in Cairo time (UTC+2 in November)', () => {
    expect(formatCairoTime(NOW)).toBe('12:00');
  });

  it('formats a slate date in Cairo', () => {
    // 23:30 UTC on the 10th is already the 11th in Cairo.
    expect(formatCairoDaySlate(Date.parse('2026-11-10T23:30:00Z'))).toBe('WED 11 NOV');
  });
});
