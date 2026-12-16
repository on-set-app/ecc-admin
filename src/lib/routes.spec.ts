import { describe, expect, it } from 'vitest';

import {
  projectPath,
  referralCodePath,
  ROUTES,
  subjectPath,
  userPath,
  usersByRolePath,
} from './routes';

describe('routes', () => {
  it('encodes ids and query values', () => {
    expect(projectPath('a/b')).toBe('/projects/a%2Fb');
    expect(userPath('u 1')).toBe('/users/u%201');
    expect(usersByRolePath('TALENT')).toBe('/users?role=TALENT');
    expect(referralCodePath('rc 1')).toBe('/referrals/codes/rc%201');
    expect(referralCodePath('rc_1', 'AUC&X')).toBe('/referrals/codes/rc_1?code=AUC%26X');
  });

  it('maps subjects to where they are handled', () => {
    expect(subjectPath('user', 'u1')).toBe('/users/u1');
    expect(subjectPath('project', '../x')).toBe('/projects/..%2Fx');
    expect(subjectPath('report', 'r1')).toBe(ROUTES.REPORTS);
    expect(subjectPath('verification', 'v1')).toBe(ROUTES.VERIFICATIONS);
    expect(subjectPath('booking', 'b1')).toBeNull();
    expect(subjectPath('user', null)).toBeNull();
    expect(subjectPath(null, 'x')).toBeNull();
  });
});
