import { ApiError } from './api';

// =============================================================================
// Error → banner/toast text (QA 2026-11-02: banners rendered String(error),
// i.e. "ApiError: Internal server error").
// =============================================================================

export const GENERIC_ERROR_MESSAGE = 'Something went wrong. Try again.';
const HTTP_SERVER_ERROR = 500;

/** Title plus the server's detail when it adds something, never the class name. */
export function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status >= HTTP_SERVER_ERROR) {
      return `The server failed (${error.status}). Try again${
        error.requestId ? ` — request ${error.requestId}` : ''
      }.`;
    }
    const detail = error.detail && error.detail !== error.message ? ` ${error.detail}` : '';
    return `${error.message}${detail}`.trim() || GENERIC_ERROR_MESSAGE;
  }
  if (error instanceof Error && error.message) return error.message;
  return GENERIC_ERROR_MESSAGE;
}

const HTTP_CONFLICT = 409;

/** A state conflict: someone else already decided / changed it. */
export function isConflict(error: unknown): boolean {
  return error instanceof ApiError && error.status === HTTP_CONFLICT;
}

const HTTP_NOT_FOUND = 404;

/** The thing asked for does not exist (or no longer does). */
export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === HTTP_NOT_FOUND;
}
