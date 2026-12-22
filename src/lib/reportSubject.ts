import { projectPath, userPath } from '@/lib/routes';
import type { AdminReportView } from '@/shared';

/**
 * "Open subject" target per subject type (QA 2026-11-02: a PROJECT went to
 * the producer's user page). Projects open their review page; profiles and
 * messages open the person behind them. Null when the subject is gone, and
 * for a report without a subject (UX phase B8: GENERAL).
 */
export function subjectHref(
  report: Pick<AdminReportView, 'subjectType' | 'subject'>,
): string | null {
  const { subject } = report;
  if (!subject?.exists) return null;
  if (report.subjectType === 'PROJECT' && subject.projectId) return projectPath(subject.projectId);
  return subject.ownerUserId ? userPath(subject.ownerUserId) : null;
}
