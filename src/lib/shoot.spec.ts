import { describe, expect, it } from 'vitest';

import { formatShoot } from './shoot';

describe('formatShoot', () => {
  it('shows a RANGE shoot as first → last day', () => {
    expect(
      formatShoot({
        shootMode: 'RANGE',
        shootDays: [],
        shootStart: '2026-12-01T00:00:00.000Z',
        shootEnd: '2026-12-04T00:00:00.000Z',
      }),
    ).toBe('1 Dec 2026 → 4 Dec 2026');
  });

  it('lists the exact days of a DAYS shoot instead of a range', () => {
    expect(
      formatShoot({
        shootMode: 'DAYS',
        shootDays: ['2026-12-01', '2026-12-04'],
        shootStart: '2026-12-01T00:00:00.000Z',
        shootEnd: '2026-12-04T00:00:00.000Z',
      }),
    ).toBe('1 Dec 2026, 4 Dec 2026');
  });

  it('renders a dash when no dates are set', () => {
    expect(
      formatShoot({ shootMode: 'RANGE', shootDays: [], shootStart: null, shootEnd: null }),
    ).toBe('—');
  });
});
