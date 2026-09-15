import { describe, expect, it } from 'vitest';

import { ApiError } from './api';
import {
  isAlreadyResolved,
  isTerminalReportStatus,
  REPORT_ERROR_MESSAGES,
  reportActionErrorMessage,
} from './reportErrors';

describe('isTerminalReportStatus', () => {
  it('is true once a decision is written', () => {
    expect(isTerminalReportStatus('RESOLVED')).toBe(true);
    expect(isTerminalReportStatus('DISMISSED')).toBe(true);
  });

  it('is false while the report is still actionable', () => {
    expect(isTerminalReportStatus('OPEN')).toBe(false);
    expect(isTerminalReportStatus('REVIEWING')).toBe(false);
  });
});

describe('reportActionErrorMessage', () => {
  it('names the already-resolved race (QA A-01)', () => {
    const error = new ApiError(409, 'REPORT_ALREADY_RESOLVED', 'Report already resolved');

    expect(isAlreadyResolved(error)).toBe(true);
    expect(reportActionErrorMessage(error)).toBe(REPORT_ERROR_MESSAGES.ALREADY_RESOLVED);
  });

  it('treats any other 409 on a report as the same race', () => {
    expect(reportActionErrorMessage(new ApiError(409, 'CONFLICT', 'Conflict'))).toBe(
      REPORT_ERROR_MESSAGES.ALREADY_RESOLVED,
    );
  });

  it('separates a missing report from a missing subject (QA A-02)', () => {
    expect(reportActionErrorMessage(new ApiError(404, 'NOT_FOUND', 'Report not found'))).toBe(
      REPORT_ERROR_MESSAGES.GONE,
    );
    expect(
      reportActionErrorMessage(new ApiError(404, 'NOT_FOUND', 'Report subject not found')),
    ).toBe(REPORT_ERROR_MESSAGES.SUBJECT_GONE);
  });

  it('handles REPORT_SUBJECT_INVALID', () => {
    expect(
      reportActionErrorMessage(new ApiError(400, 'REPORT_SUBJECT_INVALID', 'Bad subject')),
    ).toBe(REPORT_ERROR_MESSAGES.SUBJECT_INVALID);
  });

  it('falls back to the server title, then to a generic message', () => {
    expect(reportActionErrorMessage(new ApiError(500, 'INTERNAL_ERROR', 'Something broke'))).toBe(
      'Something broke',
    );
    expect(reportActionErrorMessage(new TypeError('Failed to fetch'))).toBe(
      REPORT_ERROR_MESSAGES.FAILED,
    );
  });
});
