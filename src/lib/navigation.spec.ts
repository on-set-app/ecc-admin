import { describe, expect, it } from 'vitest';

import { DEFAULT_AFTER_LOGIN, loginRedirectPath, safeNextPath } from './navigation';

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

describe('loginRedirectPath', () => {
  it('keeps the query string of the page being left', () => {
    expect(loginRedirectPath('/reports', '?status=OPEN&priority=URGENT')).toBe(
      `/login?next=${encodeURIComponent('/reports?status=OPEN&priority=URGENT')}`,
    );
    expect(safeNextPath('/reports?status=OPEN&priority=URGENT')).toBe(
      '/reports?status=OPEN&priority=URGENT',
    );
  });

  it('omits an empty query and never points at the login page', () => {
    expect(loginRedirectPath('/users', '')).toBe('/login?next=%2Fusers');
    expect(loginRedirectPath('/login', '?x=1')).toBe('/login');
    expect(loginRedirectPath(null, '')).toBe('/login');
  });
});
