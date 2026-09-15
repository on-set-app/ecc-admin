import { useMutation, useQuery } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api';
import type { AdminLoginInput, AdminMeView, TokenPair } from '@/shared';
import { clearSession, getRefreshToken, setSession } from '@/stores/session';

// /v1/admin/auth/* — the back-office's own auth surface. Nothing here is
// shared with the mobile app.
export const AUTH_QUERY_KEYS = {
  me: ['admin', 'auth', 'me'] as const,
};

export async function login(input: AdminLoginInput): Promise<TokenPair> {
  const pair = await apiRequest<TokenPair>('/admin/auth/login', {
    method: 'POST',
    body: input,
    anonymous: true,
  });
  setSession(pair);
  return pair;
}

/** Revokes the refresh family server-side, then drops the local session. */
export async function logout(): Promise<void> {
  const refreshToken = getRefreshToken();
  try {
    if (refreshToken) {
      await apiRequest<void>('/admin/auth/logout', {
        method: 'POST',
        body: { refreshToken },
        anonymous: true,
      });
    }
  } finally {
    clearSession();
  }
}

export function useLoginMutation() {
  return useMutation({ mutationFn: login });
}

export function useLogoutMutation() {
  return useMutation({ mutationFn: logout });
}

export function useMeQuery(enabled = true) {
  return useQuery({
    queryKey: AUTH_QUERY_KEYS.me,
    queryFn: () => apiRequest<AdminMeView>('/admin/auth/me'),
    enabled,
    staleTime: 5 * 60_000,
  });
}
