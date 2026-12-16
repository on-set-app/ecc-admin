import type { ActivitySubjectType, UserRole } from '@/shared';

// Every in-app path in one place. Detail routes encode their id.

export const ROUTES = {
  COMMAND_CENTER: '/',
  LOGIN: '/login',
  PROJECTS: '/projects',
  VERIFICATIONS: '/verifications',
  REPORTS: '/reports',
  BOOKINGS_ATTENTION: '/bookings-attention',
  INSIGHTS: '/insights',
  TEAM: '/team',
  USERS: '/users',
  AUDIT: '/audit',
  SKILLS: '/skills',
  REFERRALS: '/referrals',
  REFERRAL_SEAT_GRANTS: '/referrals/seat-grants',
  REFERRAL_SETTINGS: '/referrals/settings',
} as const satisfies Record<string, string>;

export const projectPath = (id: string): string => `${ROUTES.PROJECTS}/${encodeURIComponent(id)}`;
export const userPath = (id: string): string => `${ROUTES.USERS}/${encodeURIComponent(id)}`;
export const usersByRolePath = (role: UserRole): string =>
  `${ROUTES.USERS}?role=${encodeURIComponent(role)}`;
/**
 * A referral code's page. The contract has no GET-by-id, so the code itself
 * rides along as a hint the page uses to find the row again after a reload.
 */
export const referralCodePath = (id: string, code?: string | null): string =>
  `${ROUTES.REFERRALS}/codes/${encodeURIComponent(id)}${
    code ? `?code=${encodeURIComponent(code)}` : ''
  }`;
export const projectsByStatusPath = (status: string): string =>
  `${ROUTES.PROJECTS}?status=${encodeURIComponent(status)}`;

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
