import { describe, expect, it } from 'vitest';

import type { AdminReportSubject } from '@/shared';

import { subjectHref } from './reportSubject';

const subject = (over: Partial<AdminReportSubject> = {}): AdminReportSubject => ({
  exists: true,
  title: 'x',
  excerpt: null,
  ownerUserId: 'u1',
  projectId: null,
  hiddenAt: null,
  ...over,
});

describe('subjectHref', () => {
  it('opens a reported project on its review page, not the producer', () => {
    expect(subjectHref({ subjectType: 'PROJECT', subject: subject({ projectId: 'p1' }) })).toBe(
      '/projects/p1',
    );
  });

  it('opens profiles and messages on the person behind them', () => {
    expect(subjectHref({ subjectType: 'TALENT_PROFILE', subject: subject() })).toBe('/users/u1');
    expect(subjectHref({ subjectType: 'MESSAGE', subject: subject() })).toBe('/users/u1');
  });

  it('has no target once the subject is gone or has no author', () => {
    expect(subjectHref({ subjectType: 'PROJECT', subject: subject({ exists: false }) })).toBeNull();
    expect(
      subjectHref({ subjectType: 'MESSAGE', subject: subject({ ownerUserId: null }) }),
    ).toBeNull();
  });
});
