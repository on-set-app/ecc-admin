import { describe, expect, it } from 'vitest';

import { DEFAULT_AFTER_LOGIN, safeNextPath } from './navigation';

describe('safeNextPath', () => {
  it('keeps an in-app path', () => {
    expect(safeNextPath('/projects')).toBe('/projects');
    expect(safeNextPath('/reports?priority=URGENT')).toBe('/reports?priority=URGENT');
  });

  it('falls back when missing', () => {
    expect(safeNextPath(null)).toBe(DEFAULT_AFTER_LOGIN);
    expect(safeNextPath('')).toBe(DEFAULT_AFTER_LOGIN);
  });

  it('refuses anything that could leave the origin (open redirect)', () => {
    expect(safeNextPath('//evil.com')).toBe(DEFAULT_AFTER_LOGIN);
    expect(safeNextPath('/\\evil.com')).toBe(DEFAULT_AFTER_LOGIN);
    expect(safeNextPath('https://evil.com/x')).toBe(DEFAULT_AFTER_LOGIN);
    expect(safeNextPath('javascript:alert(1)')).toBe(DEFAULT_AFTER_LOGIN);
    expect(safeNextPath('evil.com')).toBe(DEFAULT_AFTER_LOGIN);
  });

  it('never bounces back to the login page itself', () => {
    expect(safeNextPath('/login')).toBe(DEFAULT_AFTER_LOGIN);
    expect(safeNextPath('/login?next=%2Fprojects')).toBe(DEFAULT_AFTER_LOGIN);
  });
});
