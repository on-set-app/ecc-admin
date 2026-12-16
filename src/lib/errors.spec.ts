import { describe, expect, it } from 'vitest';

import { ApiError } from './api';
import { errorText, GENERIC_ERROR_MESSAGE, isConflict, isNotFound } from './errors';

describe('errorText', () => {
  it('never shows the ApiError class name', () => {
    const text = errorText(new ApiError(404, 'NOT_FOUND', 'User not found'));
    expect(text).toBe('User not found');
    expect(text).not.toContain('ApiError');
  });

  it('adds the detail when it says more than the title', () => {
    expect(
      errorText(new ApiError(400, 'VALIDATION_FAILED', 'Request validation failed', 'Too short')),
    ).toBe('Request validation failed Too short');
  });

  it('names a server failure as such, with the request id', () => {
    expect(
      errorText(new ApiError(500, 'INTERNAL', 'Internal', undefined, undefined, 'req-1')),
    ).toBe('The server failed (500). Try again — request req-1.');
  });

  it('falls back for unknown values', () => {
    expect(errorText(undefined)).toBe(GENERIC_ERROR_MESSAGE);
    expect(errorText(new TypeError('Failed to fetch'))).toBe('Failed to fetch');
  });

  it('detects a 409 state conflict', () => {
    expect(isConflict(new ApiError(409, 'X', 'x'))).toBe(true);
    expect(isConflict(new ApiError(400, 'X', 'x'))).toBe(false);
  });

  it('detects a 404 not found', () => {
    expect(isNotFound(new ApiError(404, 'NOT_FOUND', 'x'))).toBe(true);
    expect(isNotFound(new ApiError(500, 'INTERNAL_ERROR', 'x'))).toBe(false);
    expect(isNotFound(new Error('x'))).toBe(false);
  });
});
