import { describe, expect, it } from 'vitest';

import type { AdminReportSubject } from '@/shared';

import { isGeneralReport, reportActionsFor, subjectHref } from './reportSubject';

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

  it('has no target for a general report, which has no subject', () => {
    expect(subjectHref({ subjectType: 'GENERAL', subject: null })).toBeNull();
  });
});

describe('general reports', () => {
  it('tells a general report from a targeted one', () => {
    expect(isGeneralReport({ subjectType: 'GENERAL' })).toBe(true);
    expect(isGeneralReport({ subjectType: 'PRODUCER_PROFILE' })).toBe(false);
  });

  it('offers Dismiss only on a general report, every action on a targeted one', () => {
    expect(reportActionsFor({ subjectType: 'GENERAL' })).toEqual(['DISMISS']);
    expect(reportActionsFor({ subjectType: 'MESSAGE' })).toEqual([
      'DISMISS',
      'RESOLVE_HIDE_SUBJECT',
      'RESOLVE_WARN',
    ]);
  });
});
