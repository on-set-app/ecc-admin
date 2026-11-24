import type { TokenPair } from '@/shared';
import { clearSession, getAccessToken, getRefreshToken, setSession } from '@/stores/session';

import { Env } from './env';

// =============================================================================
// apiRequest — the one HTTP path to the API (ported from ecc-mobile/src/lib/api.ts).
// Bearer auth from the session store, one de-duplicated refresh-then-retry on
// 401, RFC7807 error envelope → ApiError. Responses are raw (no envelope).
// Only /admin/** paths are ever used from this app.
// =============================================================================

export interface ErrorEnvelope {
  type: string;
  code: string;
  status: number;
  title: string;
  detail?: string;
  params?: Record<string, unknown>;
  requestId?: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly detail?: string,
    readonly params?: Record<string, unknown>,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  /** No Authorization header and no refresh-on-401 (login, refresh, logout). */
  anonymous?: boolean;
  signal?: AbortSignal;
  /** Internal: set on the single retry after a refresh. */
  _retried?: boolean;
}

const REFRESH_PATH = '/admin/auth/refresh';
const HTTP_NO_CONTENT = 204;
const HTTP_UNAUTHORIZED = 401;

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, anonymous = false, signal, _retried = false } = options;

  const headers = new Headers({ accept: 'application/json' });
  if (body !== undefined) headers.set('content-type', 'application/json');
  if (!anonymous) {
    const token = getAccessToken();
    if (token) headers.set('authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${Env.apiBaseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });

  if (response.status === HTTP_UNAUTHORIZED && !anonymous && !_retried) {
    const refreshed = await refreshOnce();
    if (refreshed) return apiRequest<T>(path, { ...options, _retried: true });
  }

  if (!response.ok) throw await toApiError(response);
  if (response.status === HTTP_NO_CONTENT) return undefined as T;
  return (await response.json()) as T;
}

// One refresh in flight at a time: N concurrent 401s share a single rotation,
// which matters because the backend revokes the whole family on reuse.
let pendingRefresh: Promise<boolean> | null = null;

function refreshOnce(): Promise<boolean> {
  if (!pendingRefresh) {
    pendingRefresh = doRefresh().finally(() => {
      pendingRefresh = null;
    });
  }
  return pendingRefresh;
}

async function doRefresh(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;
  try {
    const pair = await apiRequest<TokenPair>(REFRESH_PATH, {
      method: 'POST',
      body: { refreshToken },
      anonymous: true,
    });
    setSession(pair);
    return true;
  } catch (error: unknown) {
    // Only a server rejection proves the session is dead. A network blip
    // must not sign the admin out — the in-flight request just fails.
    if (error instanceof ApiError) clearSession();
    return false;
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  let envelope: Partial<ErrorEnvelope> = {};
  try {
    envelope = (await response.json()) as Partial<ErrorEnvelope>;
  } catch {
    // Non-JSON body (proxy error page etc.) — fall through to HTTP_<status>.
  }
  return new ApiError(
    response.status,
    envelope.code ?? `HTTP_${response.status}`,
    envelope.title ?? response.statusText ?? 'Request failed',
    envelope.detail,
    envelope.params,
    envelope.requestId,
  );
}
