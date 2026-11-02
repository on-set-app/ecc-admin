import type { AdminAuditRow } from '@/shared';

/** A link to the admin page for an audit subject, when one exists. */
export function auditSubjectHref(
  row: Pick<AdminAuditRow, 'subjectType' | 'subjectId'>,
): string | null {
  if (!row.subjectId) return null;
  switch (row.subjectType) {
    case 'user':
      return `/users/${row.subjectId}`;
    case 'project':
      return `/projects/${row.subjectId}`;
    default:
      return null;
  }
}
