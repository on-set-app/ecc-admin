import { ApiError } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { enumLabel } from '@/lib/labels';
import {
  ErrorCodes,
  ProducerVerificationStateValues,
  type ProducerVerificationState,
} from '@/shared';

// =============================================================================
// Project review — what a refused decision means.
// -----------------------------------------------------------------------------
// A 409 on approve is no longer only "someone decided first":
//   PROJECT_INVALID_TRANSITION       another decision landed first.
//   PRODUCER_VERIFICATION_REQUIRED   (round 4 set 2) the project has never been
//                                    live and its producer's business
//                                    verification is not APPROVED; params.state.
//   PROJECT_APPLY_DEADLINE_*         (round 4 G) the deadline no longer allows
//                                    a first publish; the server says why.
// =============================================================================

export const PROJECT_ALREADY_DECIDED_COPY =
  'This project is no longer pending review — another decision landed first.';

/** The producer's state from a PRODUCER_VERIFICATION_REQUIRED refusal, or null for any other error. */
export function producerVerificationRequiredState(
  error: unknown,
): ProducerVerificationState | 'UNKNOWN' | null {
  if (!(error instanceof ApiError) || error.code !== ErrorCodes.PRODUCER_VERIFICATION_REQUIRED) {
    return null;
  }
  const state = error.params?.state;
  return typeof state === 'string' &&
    (ProducerVerificationStateValues as readonly string[]).includes(state)
    ? (state as ProducerVerificationState)
    : 'UNKNOWN';
}

export function producerVerificationRequiredMessage(
  state: ProducerVerificationState | 'UNKNOWN',
): string {
  const now = state === 'UNKNOWN' ? 'not approved' : enumLabel(state).toLowerCase();
  return `Not published: the producer's business verification is ${now}. A project that has never been live can go live only once the producer's documents are approved — review them in Verifications.`;
}

export function projectApproveErrorMessage(error: unknown): string {
  const state = producerVerificationRequiredState(error);
  if (state) return producerVerificationRequiredMessage(state);
  if (error instanceof ApiError && error.code === ErrorCodes.PROJECT_INVALID_TRANSITION) {
    return PROJECT_ALREADY_DECIDED_COPY;
  }
  return errorText(error);
}
