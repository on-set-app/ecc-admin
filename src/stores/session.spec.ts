import { beforeEach, describe, expect, it } from 'vitest';

import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  getSession,
  isAdminSession,
  SESSION_STORAGE_KEY,
  setSession,
  useSessionStore,
} from './session';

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

describe('session store', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearSession();
  });

  it('starts empty', () => {
    expect(getSession()).toBeNull();
    expect(getAccessToken()).toBeNull();
    expect(isAdminSession()).toBe(false);
  });

  it('stores a token pair and exposes the tokens', () => {
    setSession(PAIR);

    expect(getAccessToken()).toBe('access-1');
    expect(getRefreshToken()).toBe('refresh-1');
    expect(isAdminSession()).toBe(true);
  });

  it('persists to localStorage under a versioned key and hydrates back', async () => {
    setSession(PAIR);

    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    expect(raw).toContain('access-1');

    // Simulate a fresh tab: memory empty, storage still holds the pair.
    useSessionStore.setState({ session: null });
    window.localStorage.setItem(SESSION_STORAGE_KEY, raw as string);
    await useSessionStore.persist.rehydrate();
    expect(getAccessToken()).toBe('access-1');
  });

  it('clearSession wipes memory and storage', () => {
    setSession(PAIR);

    clearSession();

    expect(getSession()).toBeNull();
    expect(window.localStorage.getItem(SESSION_STORAGE_KEY) ?? '').not.toContain('access-1');
  });

  it('a non-admin pair is not an admin session', () => {
    setSession({ ...PAIR, user: { ...PAIR.user, role: 'TALENT' } });

    expect(isAdminSession()).toBe(false);
  });
});
