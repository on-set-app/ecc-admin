import { describe, expect, it } from 'vitest';

import { ApiError } from './api';
import {
  PROJECT_ALREADY_DECIDED_COPY,
  producerVerificationRequiredMessage,
  producerVerificationRequiredState,
  projectApproveErrorMessage,
} from './projectErrors';

const verificationRequired = (state?: unknown) =>
  new ApiError(
    409,
    'PRODUCER_VERIFICATION_REQUIRED',
    'Producer verification required',
    "This project has never been live, and its producer's business verification is PENDING.",
    state === undefined ? undefined : { state },
  );

describe('projectApproveErrorMessage', () => {
  it("explains PRODUCER_VERIFICATION_REQUIRED with the producer's state", () => {
    const message = projectApproveErrorMessage(verificationRequired('PENDING'));
    expect(message).toBe(producerVerificationRequiredMessage('PENDING'));
    expect(message).toContain("producer's business verification is pending");
    expect(message).toContain('Verifications');
    expect(message).not.toBe(PROJECT_ALREADY_DECIDED_COPY);

    expect(projectApproveErrorMessage(verificationRequired('NOT_SUBMITTED'))).toContain(
      'is not submitted',
    );
  });

  it('copes with a missing or unknown state', () => {
    expect(producerVerificationRequiredState(verificationRequired())).toBe('UNKNOWN');
    expect(producerVerificationRequiredState(verificationRequired('SOMETHING_NEW'))).toBe(
      'UNKNOWN',
    );
    expect(projectApproveErrorMessage(verificationRequired())).toContain('is not approved');
  });

  it('keeps the race message for PROJECT_INVALID_TRANSITION only', () => {
    expect(
      projectApproveErrorMessage(
        new ApiError(409, 'PROJECT_INVALID_TRANSITION', 'Project was already decided'),
      ),
    ).toBe(PROJECT_ALREADY_DECIDED_COPY);
  });

  it("shows any other refusal's own words (e.g. an apply-deadline 409)", () => {
    expect(
      projectApproveErrorMessage(
        new ApiError(409, 'PROJECT_APPLY_DEADLINE_PAST', 'Apply deadline passed', 'Move it.'),
      ),
    ).toBe('Apply deadline passed Move it.');
  });

  it('is null-safe for non-API errors', () => {
    expect(producerVerificationRequiredState(new Error('x'))).toBeNull();
    expect(projectApproveErrorMessage(new TypeError('Failed to fetch'))).toBe('Failed to fetch');
  });
});
