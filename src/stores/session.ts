import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { browserStorage } from '@/lib/browserStorage';
import type { TokenPair } from '@/shared';

// Identity = the TokenPair.user blob from /admin/auth/login|refresh (the API
// has no other "who am I" source on cold start). Persisted like the mobile
// app does; admin TTLs are enforced server-side (10m access / 12h refresh).
export const SESSION_STORAGE_KEY = 'ecc-admin.session.v1';

interface SessionState {
  session: TokenPair | null;
  setSession: (pair: TokenPair) => void;
  clearSession: () => void;
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      session: null,
      setSession: (pair) => set({ session: pair }),
      clearSession: () => set({ session: null }),
    }),
    {
      name: SESSION_STORAGE_KEY,
      storage: createJSONStorage(browserStorage),
      partialize: (state) => ({ session: state.session }),
    },
  ),
);

// Non-hook accessors for code outside React (the API client).
export const getSession = (): TokenPair | null => useSessionStore.getState().session;
export const getAccessToken = (): string | null => getSession()?.accessToken ?? null;
export const getRefreshToken = (): string | null => getSession()?.refreshToken ?? null;
export const setSession = (pair: TokenPair): void => useSessionStore.getState().setSession(pair);
export const clearSession = (): void => useSessionStore.getState().clearSession();
export const isAdminSession = (): boolean => getSession()?.user.role === 'ADMIN';
