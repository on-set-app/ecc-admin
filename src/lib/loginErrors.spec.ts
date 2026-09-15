import { describe, expect, it } from 'vitest';

import { ApiError } from './api';
import { LOGIN_ERROR_MESSAGES, loginErrorMessage, retryAfterMinutes } from './loginErrors';

function lockedError(params?: Record<string, unknown>): ApiError {
  return new ApiError(429, 'ADMIN_LOGIN_LOCKED', 'Too many attempts', undefined, params, 'req-1');
}

describe('retryAfterMinutes', () => {
  it('rounds part-minutes up', () => {
    expect(retryAfterMinutes({ retryAfterSeconds: 61 })).toBe(2);
    expect(retryAfterMinutes({ retryAfterSeconds: 600 })).toBe(10);
    expect(retryAfterMinutes({ retryAfterSeconds: 899 })).toBe(15);
  });

  it('never returns less than a minute', () => {
    expect(retryAfterMinutes({ retryAfterSeconds: 0 })).toBe(1);
    expect(retryAfterMinutes({ retryAfterSeconds: 5 })).toBe(1);
    expect(retryAfterMinutes({ retryAfterSeconds: -30 })).toBe(1);
  });

  it('falls back to a minute when the param is missing or not a number', () => {
    expect(retryAfterMinutes(undefined)).toBe(1);
    expect(retryAfterMinutes({})).toBe(1);
    expect(retryAfterMinutes({ retryAfterSeconds: '600' })).toBe(1);
    expect(retryAfterMinutes({ retryAfterSeconds: Number.NaN })).toBe(1);
  });
});

describe('loginErrorMessage', () => {
  it('tells the operator how long the lockout lasts (QA A-03)', () => {
    expect(loginErrorMessage(lockedError({ retryAfterSeconds: 840 }))).toBe(
      'Too many attempts. Try again in 14 minutes.',
    );
  });

  it('says "minute" when only one is left', () => {
    expect(loginErrorMessage(lockedError({ retryAfterSeconds: 30 }))).toBe(
      'Too many attempts. Try again in 1 minute.',
    );
  });

  it('still names the lockout when the retry hint is absent', () => {
    expect(loginErrorMessage(lockedError())).toBe('Too many attempts. Try again in 1 minute.');
  });

  it('keeps the non-enumerating copy for bad credentials', () => {
    const error = new ApiError(401, 'ADMIN_INVALID_CREDENTIALS', 'Invalid email or password');

    expect(loginErrorMessage(error)).toBe(LOGIN_ERROR_MESSAGES.INVALID_CREDENTIALS);
  });

  it('falls back to the generic 429 copy for other throttling', () => {
    const error = new ApiError(429, 'RATE_LIMITED', 'Too many requests');

    expect(loginErrorMessage(error)).toBe(LOGIN_ERROR_MESSAGES.RATE_LIMITED);
  });

  it('treats anything else — including a network failure — as unavailable', () => {
    expect(loginErrorMessage(new ApiError(500, 'INTERNAL_ERROR', 'Boom'))).toBe(
      LOGIN_ERROR_MESSAGES.UNAVAILABLE,
    );
    expect(loginErrorMessage(new TypeError('Failed to fetch'))).toBe(
      LOGIN_ERROR_MESSAGES.UNAVAILABLE,
    );
  });
});
