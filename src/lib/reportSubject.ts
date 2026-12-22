import { projectPath, userPath } from '@/lib/routes';
import {
  REPORT_SUBJECT_GENERAL,
  ReportResolutionActionValues,
  type AdminReportView,
  type ReportResolutionAction,
  type ReportSubjectType,
} from '@/shared';

/**
 * UX phase B8: a GENERAL report ("Report a concern" in the app's settings) is
 * about no particular subject: its subjectId and subject are null.
 */
export function isGeneralReport(report: { subjectType: ReportSubjectType }): boolean {
  return report.subjectType === REPORT_SUBJECT_GENERAL;
}

/**
 * The resolutions a report takes. Hiding and warning act on a subject, so a
 * GENERAL report takes Dismiss only (the API answers 400 to the others).
 */
export function reportActionsFor(report: {
  subjectType: ReportSubjectType;
}): readonly ReportResolutionAction[] {
  return isGeneralReport(report) ? ['DISMISS'] : ReportResolutionActionValues;
}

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
