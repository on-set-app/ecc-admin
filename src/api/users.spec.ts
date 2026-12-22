import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setSession } from '@/stores/session';

import { ApiError } from '@/lib/api';
import { restoreUser } from './users';

const PAIR = {
  accessToken: 'access-1',
  refreshToken: 'refresh-1',
  expiresIn: 600,
  user: {
    id: 'adm-1',
    role: 'ADMIN' as const,
    roleConfirmed: true,
    locale: 'en',
    fullName: null,
    email: 'admin@onset.dev',
  },
};

function jsonResponse(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
  });
}

function errorEnvelope(status: number, code: string, title: string): Response {
  return jsonResponse(status, {
    type: `urn:onset:error:${code}`,
    code,
    status,
    title,
    requestId: 'req-1',
    timestamp: new Date().toISOString(),
  });
}

describe('restoreUser', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    window.localStorage.clear();
    setSession(PAIR);
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('POSTs /admin/users/:id/restore and returns the updated summary', async () => {
    const summary = {
      id: 'u1',
      role: 'TALENT',
      phone: '+201099900000',
      email: null,
      fullName: 'Restored Person',
      displayName: 'Restored Person',
      verified: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      deletedAt: null,
      suspendedAt: null,
      suspensionReason: null,
    };
    fetchMock.mockResolvedValueOnce(jsonResponse(200, summary));

    const result = await restoreUser('u1');

    expect(result).toEqual(summary);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('http://localhost:3000/v1/admin/users/u1/restore');
    expect(init?.method).toBe('POST');
  });

  it('surfaces a 409 when the account is not deleted', async () => {
    fetchMock.mockResolvedValueOnce(errorEnvelope(409, 'CONFLICT', 'Account is not deleted'));

    const err = await restoreUser('u1').catch((e: unknown) => e);

    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(409);
    expect((err as ApiError).message).toBe('Account is not deleted');
  });
});
