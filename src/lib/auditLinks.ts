import { subjectPath, SubjectTypes } from '@/lib/routes';
import type { AdminAuditRow } from '@/shared';

/** A link to the admin page for an audit subject (users and projects only). */
export function auditSubjectHref(
  row: Pick<AdminAuditRow, 'subjectType' | 'subjectId'>,
): string | null {
  if (row.subjectType !== SubjectTypes.USER && row.subjectType !== SubjectTypes.PROJECT) {
    return null;
  }
  return subjectPath(row.subjectType, row.subjectId);
}
