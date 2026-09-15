import { ApiError } from '@/lib/api';
import { ErrorCodes, type ReportStatus } from '@/shared';

// =============================================================================
// Report moderation — terminal states and failure copy.
// -----------------------------------------------------------------------------
// QA A-01: a second resolve used to return 200 and silently rewrite the
// decision (a RESOLVE_HIDE_SUBJECT became DISMISSED while the talent stayed
// hidden). Q1.8 makes that 409 REPORT_ALREADY_RESOLVED, so the panel hides the
// actions on a terminal report and treats a 409 as "someone got there first".
// =============================================================================

export const TERMINAL_REPORT_STATUSES = [
  'RESOLVED',
  'DISMISSED',
] as const satisfies readonly ReportStatus[];

/** A decision is written once: no resolve, no dismiss, no re-open. */
export function isTerminalReportStatus(status: ReportStatus): boolean {
  return (TERMINAL_REPORT_STATUSES as readonly ReportStatus[]).includes(status);
}

export const REPORT_ERROR_MESSAGES = {
  ALREADY_RESOLVED: 'This report was already resolved.',
  GONE: 'This report no longer exists.',
  SUBJECT_GONE: 'The reported subject no longer exists — nothing was hidden.',
  SUBJECT_INVALID: 'This report does not point at a valid subject.',
  FAILED: 'Request failed',
} as const satisfies Record<string, string>;

const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;
/** The backend's own title for the A-02 case (hiding a subject that is gone). */
const SUBJECT_NOT_FOUND_TITLE = 'Report subject not found';

/** True for the race: the report reached a terminal state between load and click. */
export function isAlreadyResolved(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  return error.code === ErrorCodes.REPORT_ALREADY_RESOLVED || error.status === HTTP_CONFLICT;
}

export function reportActionErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return REPORT_ERROR_MESSAGES.FAILED;
  if (isAlreadyResolved(error)) return REPORT_ERROR_MESSAGES.ALREADY_RESOLVED;
  if (error.code === ErrorCodes.REPORT_SUBJECT_INVALID) {
    return REPORT_ERROR_MESSAGES.SUBJECT_INVALID;
  }
  if (error.status === HTTP_NOT_FOUND) {
    return error.message === SUBJECT_NOT_FOUND_TITLE
      ? REPORT_ERROR_MESSAGES.SUBJECT_GONE
      : REPORT_ERROR_MESSAGES.GONE;
  }
  return error.message || REPORT_ERROR_MESSAGES.FAILED;
}
