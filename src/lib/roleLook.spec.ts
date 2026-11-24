import { describe, expect, it } from 'vitest';

import { formatRange, formatRoleLook } from './roleLook';

const open = { heightMinCm: null, heightMaxCm: null, weightMinKg: null, weightMaxKg: null };

describe('formatRoleLook', () => {
  it('shows a dash for a role that asks for no look', () => {
    expect(formatRoleLook(open)).toBe('—');
  });

  it('joins both ranges, open sides included', () => {
    expect(formatRoleLook({ ...open, heightMinCm: 170, heightMaxCm: 185, weightMaxKg: 80 })).toBe(
      '170–185 cm · ≤ 80 kg',
    );
    expect(formatRoleLook({ ...open, weightMinKg: 60 })).toBe('≥ 60 kg');
  });

  it('formats a single range', () => {
    expect(formatRange(null, null, 'cm')).toBeNull();
    expect(formatRange(160, null, 'cm')).toBe('≥ 160 cm');
  });
});
