import { describe, expect, it } from 'vitest';

import { projectPath, ROUTES, subjectPath, userPath, usersByRolePath } from './routes';
import { REPORT_LINK_PARAM, reportPath } from './routes';

describe('routes', () => {
  it('encodes ids and query values', () => {
    expect(projectPath('a/b')).toBe('/projects/a%2Fb');
    expect(userPath('u 1')).toBe('/users/u%201');
    expect(usersByRolePath('TALENT')).toBe('/users?role=TALENT');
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

  it('links to one report in the queue, whatever its status', () => {
    expect(reportPath('r 1')).toBe(`/reports?status=ALL&${REPORT_LINK_PARAM}=r+1`);
  });
});
