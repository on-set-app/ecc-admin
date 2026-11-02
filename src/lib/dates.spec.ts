import { describe, expect, it } from 'vitest';

import { formatCalendarDate } from './dates';

describe('formatCalendarDate', () => {
  it('shows the stored calendar day with no time and no zone shift', () => {
    expect(formatCalendarDate('1995-05-05T00:00:00.000Z')).toBe('5 May 1995');
    expect(formatCalendarDate('1995-05-05')).toBe('5 May 1995');
  });

  it('renders a dash when missing', () => {
    expect(formatCalendarDate(null)).toBe('—');
    expect(formatCalendarDate('nonsense')).toBe('—');
  });
});
