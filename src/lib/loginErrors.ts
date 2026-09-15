import { ApiError } from '@/lib/api';
import { ErrorCodes } from '@/shared';

// =============================================================================
// Login failure → operator-facing copy.
// -----------------------------------------------------------------------------
// QA A-03: after 10 failures the backend locks the email for 15 minutes and a
// correct password looked like a wrong one. Q1.10 gave that case its own code,
// ADMIN_LOGIN_LOCKED (429) with `params.retryAfterSeconds`, so the panel can
// say how long the wait is. The lock is per-email and post-threshold only, so
// naming it leaks nothing an attacker who already triggered it does not know.
// =============================================================================

export const LOGIN_ERROR_MESSAGES = {
  INVALID_CREDENTIALS: 'Invalid email or password.',
  /** Fallback for any other 429 (generic throttling, no retry hint). */
  RATE_LIMITED: 'Too many attempts. Try again in a few minutes.',
  UNAVAILABLE: 'Could not sign in. Check the API is reachable and try again.',
} as const satisfies Record<string, string>;

const SECONDS_PER_MINUTE = 60;
const MIN_RETRY_MINUTES = 1;
const HTTP_TOO_MANY_REQUESTS = 429;

/**
 * Whole minutes left on the lock, rounded up and never below one — "try again
 * in 0 minutes" reads as a bug, and the server rounds the same way.
 */
export function retryAfterMinutes(params: Record<string, unknown> | undefined): number {
  const seconds = params?.retryAfterSeconds;
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return MIN_RETRY_MINUTES;
  return Math.max(MIN_RETRY_MINUTES, Math.ceil(seconds / SECONDS_PER_MINUTE));
}

export function lockedOutMessage(params?: Record<string, unknown>): string {
  const minutes = retryAfterMinutes(params);
  return `Too many attempts. Try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
}

export function loginErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return LOGIN_ERROR_MESSAGES.UNAVAILABLE;
  // Before the generic 429 branch: the locked case carries a retry hint.
  if (error.code === ErrorCodes.ADMIN_LOGIN_LOCKED) return lockedOutMessage(error.params);
  if (error.code === ErrorCodes.ADMIN_INVALID_CREDENTIALS) {
    return LOGIN_ERROR_MESSAGES.INVALID_CREDENTIALS;
  }
  if (error.status === HTTP_TOO_MANY_REQUESTS) return LOGIN_ERROR_MESSAGES.RATE_LIMITED;
  return LOGIN_ERROR_MESSAGES.UNAVAILABLE;
}
