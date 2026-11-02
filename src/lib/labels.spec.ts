import { describe, expect, it } from 'vitest';

import { enumLabel, enumOptions, humanizeEnum } from './labels';

describe('enumLabel', () => {
  it('humanizes a plain enum value', () => {
    expect(enumLabel('PENDING_REVIEW')).toBe('Pending review');
    expect(humanizeEnum('URGENT')).toBe('Urgent');
  });

  it('uses the explicit label where humanizing reads wrong', () => {
    expect(enumLabel('NATIONAL_ID')).toBe('National ID');
    expect(enumLabel('PORTFOLIO_URL')).toBe('Portfolio link');
    expect(enumLabel('OFF_PLATFORM_CONTACT')).toBe('Off-platform contact');
  });

  it('renders a dash for a missing value', () => {
    expect(enumLabel(null)).toBe('—');
  });

  it('builds labelled select options', () => {
    expect(enumOptions(['OPEN', 'REVIEWING'] as const)).toEqual([
      { value: 'OPEN', label: 'Open' },
      { value: 'REVIEWING', label: 'Reviewing' },
    ]);
  });
});
