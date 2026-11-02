import { describe, expect, it } from 'vitest';

import { readEnumParam, withParams } from './urlFilters';

const STATUSES = ['OPEN', 'RESOLVED'] as const;

describe('readEnumParam', () => {
  it('accepts a known value and ignores anything else', () => {
    expect(readEnumParam(new URLSearchParams('status=OPEN'), 'status', STATUSES)).toBe('OPEN');
    expect(readEnumParam(new URLSearchParams('status=nope'), 'status', STATUSES)).toBeUndefined();
    expect(readEnumParam(new URLSearchParams(''), 'status', STATUSES)).toBeUndefined();
  });
});

describe('withParams', () => {
  it('sets, replaces and drops values, keeping the others', () => {
    const current = new URLSearchParams('status=OPEN&priority=HIGH');
    expect(withParams('/reports', current, { status: 'RESOLVED' })).toBe(
      '/reports?status=RESOLVED&priority=HIGH',
    );
    expect(withParams('/reports', current, { status: undefined, priority: '' })).toBe('/reports');
  });
});
