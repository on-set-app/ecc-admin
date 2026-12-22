import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearSession, getAccessToken, getSession, setSession } from '@/stores/session';

import { ApiError, apiRequest } from './api';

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
const ROTATED = { ...PAIR, accessToken: 'access-2', refreshToken: 'refresh-2' };

function jsonResponse(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
  });
}

function errorEnvelope(status: number, code: string): Response {
  return jsonResponse(status, {
    type: `https://api.eccasting.com/errors/${code}`,
    code,
    status,
    title: code,
    requestId: 'req-1',
    timestamp: new Date().toISOString(),
  });
}

describe('apiRequest', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    window.localStorage.clear();
    clearSession();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('calls the admin API with a Bearer token and parses JSON', async () => {
    setSession(PAIR);
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { ok: true }));

    const result = await apiRequest<{ ok: boolean }>('/admin/auth/me');

    expect(result).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('http://localhost:3000/v1/admin/auth/me');
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer access-1');
  });

  it('returns undefined for 204', async () => {
    setSession(PAIR);
    fetchMock.mockResolvedValueOnce(jsonResponse(204));

    await expect(apiRequest('/admin/auth/logout', { method: 'POST' })).resolves.toBeUndefined();
  });

  it('throws ApiError carrying the envelope code on a non-2xx', async () => {
    setSession(PAIR);
    fetchMock.mockResolvedValueOnce(errorEnvelope(409, 'PROJECT_INVALID_TRANSITION'));

    const err = await apiRequest('/admin/projects/p1/approve', { method: 'POST' }).catch(
      (e: unknown) => e,
    );

    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(409);
    expect((err as ApiError).code).toBe('PROJECT_INVALID_TRANSITION');
  });

  it('on 401 refreshes via /admin/auth/refresh and retries once with the new token', async () => {
    setSession(PAIR);
    fetchMock
      .mockResolvedValueOnce(errorEnvelope(401, 'UNAUTHORIZED'))
      .mockResolvedValueOnce(jsonResponse(200, ROTATED))
      .mockResolvedValueOnce(jsonResponse(200, { me: true }));

    const result = await apiRequest<{ me: boolean }>('/admin/auth/me');

    expect(result).toEqual({ me: true });
    const refreshCall = fetchMock.mock.calls[1];
    expect(String(refreshCall[0])).toBe('http://localhost:3000/v1/admin/auth/refresh');
    expect(JSON.parse(String(refreshCall[1]?.body))).toEqual({ refreshToken: 'refresh-1' });
    const retry = fetchMock.mock.calls[2];
    expect(new Headers(retry[1]?.headers).get('authorization')).toBe('Bearer access-2');
    expect(getAccessToken()).toBe('access-2');
  });

  it('de-duplicates concurrent refreshes', async () => {
    setSession(PAIR);
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/admin/auth/refresh')) return jsonResponse(200, ROTATED);
      const auth = new Headers(init?.headers).get('authorization');
      return auth === 'Bearer access-2'
        ? jsonResponse(200, { ok: true })
        : errorEnvelope(401, 'UNAUTHORIZED');
    });

    await Promise.all([apiRequest('/admin/projects'), apiRequest('/admin/reports')]);

    const refreshCalls = fetchMock.mock.calls.filter(([u]) =>
      String(u).endsWith('/admin/auth/refresh'),
    );
    expect(refreshCalls).toHaveLength(1);
  });

  it('clears the session and throws when the refresh itself fails', async () => {
    setSession(PAIR);
    fetchMock
      .mockResolvedValueOnce(errorEnvelope(401, 'UNAUTHORIZED'))
      .mockResolvedValueOnce(errorEnvelope(401, 'REFRESH_TOKEN_INVALID'));

    await expect(apiRequest('/admin/auth/me')).rejects.toBeInstanceOf(ApiError);
    expect(getSession()).toBeNull();
  });

  it('on 401 with no session at all, makes no refresh call and surfaces the 401', async () => {
    fetchMock.mockResolvedValueOnce(errorEnvelope(401, 'UNAUTHORIZED'));

    const err = await apiRequest('/admin/auth/me').catch((e: unknown) => e);

    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('keeps the session when the refresh fails for network reasons (not an auth rejection)', async () => {
    setSession(PAIR);
    fetchMock
      .mockResolvedValueOnce(errorEnvelope(401, 'UNAUTHORIZED'))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(apiRequest('/admin/auth/me')).rejects.toBeInstanceOf(ApiError);
    expect(getSession()).not.toBeNull();
  });

  it('anonymous requests send no token and never refresh', async () => {
    setSession(PAIR);
    fetchMock.mockResolvedValueOnce(errorEnvelope(401, 'ADMIN_INVALID_CREDENTIALS'));

    await expect(
      apiRequest('/admin/auth/login', { method: 'POST', body: {}, anonymous: true }),
    ).rejects.toBeInstanceOf(ApiError);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).has('authorization')).toBe(false);
  });
});
