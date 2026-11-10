import { describe, expect, it } from 'vitest';

import { auditSubjectHref } from './auditLinks';

describe('auditSubjectHref', () => {
  it('links users and projects with an encoded id', () => {
    expect(auditSubjectHref({ subjectType: 'user', subjectId: 'u/1' })).toBe('/users/u%2F1');
    expect(auditSubjectHref({ subjectType: 'project', subjectId: 'p?x' })).toBe('/projects/p%3Fx');
  });

  it('has no link for other subjects or a missing id', () => {
    expect(auditSubjectHref({ subjectType: 'report', subjectId: 'r1' })).toBeNull();
    expect(auditSubjectHref({ subjectType: 'user', subjectId: null })).toBeNull();
  });
});
