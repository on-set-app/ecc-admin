import { describe, expect, it } from 'vitest';

import { formatCairoDaySlate, formatCairoTime } from './time';

const NOW = Date.parse('2026-11-10T10:00:00Z');
describe('Cairo display', () => {
  it('formats the live-pill clock in Cairo time (UTC+2 in November)', () => {
    expect(formatCairoTime(NOW)).toBe('12:00');
  });

  it('formats a slate date in Cairo', () => {
    // 23:30 UTC on the 10th is already the 11th in Cairo.
    expect(formatCairoDaySlate(Date.parse('2026-11-10T23:30:00Z'))).toBe('WED 11 NOV');
  });
});
