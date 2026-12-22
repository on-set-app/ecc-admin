import type { ActivitySubjectType, UserRole } from '@/shared';

import { ALL_FILTER } from './urlFilters';

// Every in-app path in one place. Detail routes encode their id.

export const ROUTES = {
  COMMAND_CENTER: '/',
  LOGIN: '/login',
  PROJECTS: '/projects',
  VERIFICATIONS: '/verifications',
  REPORTS: '/reports',
  TALENT_BLOCKS: '/talent-blocks',
  BOOKINGS_ATTENTION: '/bookings-attention',
  INSIGHTS: '/insights',
  TEAM: '/team',
  USERS: '/users',
  AUDIT: '/audit',
  PRODUCER_ACCOUNT_TYPES: '/producer-account-types',
  PROJECT_TYPES: '/project-types',
  SKILLS: '/skills',
  REFERRALS: '/referrals',
  REFERRAL_SEAT_GRANTS: '/referrals/seat-grants',
  REFERRAL_SETTINGS: '/referrals/settings',
  SUPPORT_REQUESTS: '/support-requests',
} as const satisfies Record<string, string>;

export const projectPath = (id: string): string => `${ROUTES.PROJECTS}/${encodeURIComponent(id)}`;
export const userPath = (id: string): string => `${ROUTES.USERS}/${encodeURIComponent(id)}`;
export const usersByRolePath = (role: UserRole): string =>
  `${ROUTES.USERS}?role=${encodeURIComponent(role)}`;
/** A referral code's page (loaded with GET /admin/referrals/codes/:id). */
export const referralCodePath = (id: string): string =>
  `${ROUTES.REFERRALS}/codes/${encodeURIComponent(id)}`;
export const projectsByStatusPath = (status: string): string =>
  `${ROUTES.PROJECTS}?status=${encodeURIComponent(status)}`;

/** The reports queue's parameter naming one report to open. */
export const REPORT_LINK_PARAM = 'report';
/**
 * One report in the queue, opened in its drawer. The queue shows every status
 * (a decided report is still found); there is no single-report read.
 */
export const reportPath = (id: string): string =>
  `${ROUTES.REPORTS}?${new URLSearchParams({ status: ALL_FILTER, [REPORT_LINK_PARAM]: id })}`;

/** The support inbox's parameter naming one request to open. */
export const SUPPORT_REQUEST_LINK_PARAM = 'request';
/** One support request, opened in the inbox's drawer (read with GET /admin/support-requests/:id). */
export const supportRequestPath = (id: string): string =>
  `${ROUTES.SUPPORT_REQUESTS}?${new URLSearchParams({ [SUPPORT_REQUEST_LINK_PARAM]: id })}`;

/** Subject types shared by the activity feed and the audit trail. */
export const SubjectTypes = {
  USER: 'user',
  PROJECT: 'project',
  APPLICATION: 'application',
  BOOKING: 'booking',
  REPORT: 'report',
  VERIFICATION: 'verification',
} as const satisfies Record<string, ActivitySubjectType>;
export type SubjectType = (typeof SubjectTypes)[keyof typeof SubjectTypes];

/**
 * Where a subject is handled in the back office: users and projects have
 * their own pages, reports and verifications are worked in their queues.
 */
export function subjectPath(
  type: string | null | undefined,
  id: string | null | undefined,
): string | null {
  if (!type || !id) return null;
  switch (type) {
    case SubjectTypes.USER:
      return userPath(id);
    case SubjectTypes.PROJECT:
      return projectPath(id);
    case SubjectTypes.REPORT:
      return ROUTES.REPORTS;
    case SubjectTypes.VERIFICATION:
      return ROUTES.VERIFICATIONS;
    default:
      return null;
  }
}
