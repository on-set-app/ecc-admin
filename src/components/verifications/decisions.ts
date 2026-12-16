import { ApiError } from '@/lib/api';
import { errorText } from '@/lib/errors';
import {
  ErrorCodes,
  isVerificationPersonalIdKind,
  isVerificationTalentKind,
  VERIFICATION_LICENCE_KINDS,
  type AdminVerificationView,
  type ApproveVerificationInput,
  type VerificationKind,
} from '@/shared';

// =============================================================================
// What a reviewer may do with a verification row — mirrors the backend's
// VerificationService.approve/reject guards (round 4 set 2) so the panel never
// offers a button the API refuses.
//
//   MANUAL row            approve and reject while PENDING.
//   DIDIT row, producer   reject at any time; approve only after a LIVE pass
//                         (providerEnvironment "live", providerStatus
//                         "Approved"). A sandbox check can never verify a
//                         producer, so it can only be rejected.
//   DIDIT row, talent     neither: Didit's signed result decides it.
// =============================================================================

/** Didit's providerStatus for a passed check. */
export const DIDIT_PASSED_STATUS = 'Approved';

export const DECISION_BLOCKED_COPY = {
  SANDBOX:
    "This identity check ran in Didit's sandbox, which cannot verify a producer. Reject it so the producer can upload their ID instead.",
  AWAITING_PASS:
    'Approve unlocks once Didit has passed this identity check. You can reject it at any time.',
} as const;

export interface DecisionAvailability {
  /** Show the Approve / Reject buttons at all. */
  show: boolean;
  canApprove: boolean;
  canReject: boolean;
  /** Why Approve is shown but disabled. */
  approveBlockedReason: string | null;
}

const NO_DECISION: DecisionAvailability = {
  show: false,
  canApprove: false,
  canReject: false,
  approveBlockedReason: null,
};
const FULL_DECISION: DecisionAvailability = {
  show: true,
  canApprove: true,
  canReject: true,
  approveBlockedReason: null,
};

/**
 * The backend's `filedAsOf`: every non-talent kind is a producer filing; a
 * NATIONAL_ID / PASSPORT is one when the account has a producer profile and no
 * talent profile, which is exactly when the admin view's profile is PRODUCER.
 */
export function isFiledByProducer(v: Pick<AdminVerificationView, 'kind' | 'profile'>): boolean {
  if (!isVerificationTalentKind(v.kind)) return true;
  return v.profile?.kind === 'PRODUCER';
}

export function decisionAvailability(v: AdminVerificationView): DecisionAvailability {
  if (v.status !== 'PENDING') return NO_DECISION;
  if (v.provider !== 'DIDIT') return FULL_DECISION;
  if (!isFiledByProducer(v)) return NO_DECISION;
  if (v.providerEnvironment !== 'live') {
    return {
      ...FULL_DECISION,
      canApprove: false,
      approveBlockedReason: DECISION_BLOCKED_COPY.SANDBOX,
    };
  }
  if (v.providerStatus !== DIDIT_PASSED_STATUS) {
    return {
      ...FULL_DECISION,
      canApprove: false,
      approveBlockedReason: DECISION_BLOCKED_COPY.AWAITING_PASS,
    };
  }
  return FULL_DECISION;
}

/**
 * Where an approval's reference number may go:
 *   none     personal-ID kinds — the backend refuses one (400): an ID number is
 *            personal data and must never reach the trust card.
 *   public   licence kinds — shown on the producer's public trust card.
 *   private  anything else — accepted and kept, never shown publicly.
 */
export type ReferenceNumberUse = 'none' | 'public' | 'private';

export function referenceNumberUse(kind: VerificationKind): ReferenceNumberUse {
  if (isVerificationPersonalIdKind(kind)) return 'none';
  return (VERIFICATION_LICENCE_KINDS as readonly VerificationKind[]).includes(kind)
    ? 'public'
    : 'private';
}

/** The approve body: never a reference number on a personal ID, never a blank one. */
export function approveInputFor(
  kind: VerificationKind,
  values: { referenceNumber?: string | null } | undefined,
): ApproveVerificationInput {
  if (referenceNumberUse(kind) === 'none') return {};
  const referenceNumber = values?.referenceNumber?.trim();
  return referenceNumber ? { referenceNumber } : {};
}

/**
 * Who decided a row. Admins now decide producers' Didit rows too, and then the
 * backend records the admin (`reviewer`); only a row with no reviewer was
 * decided by Didit's own signed result.
 */
export function decidedByLabel(v: Pick<AdminVerificationView, 'provider' | 'reviewer'>): string {
  if (v.reviewer) return v.reviewer.email ?? v.reviewer.fullName ?? v.reviewer.userId;
  return v.provider === 'DIDIT' ? 'Didit' : 'an admin';
}

export const ALREADY_DECIDED_COPY =
  'This verification was already decided — the list is refreshed.';

/** VERIFICATION_NOT_PENDING is the race; any other refusal says why in its own words. */
export function verificationDecisionErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code === ErrorCodes.VERIFICATION_NOT_PENDING) {
    return ALREADY_DECIDED_COPY;
  }
  return errorText(error);
}
