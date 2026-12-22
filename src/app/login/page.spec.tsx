import { render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { clearSession, setSession } from '@/stores/session';

import LoginPage from './page';

const replace = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  useSearchParams: () => new URLSearchParams('next=%2Freports%3Fstatus%3DOPEN'),
}));

vi.mock('@/api/auth', () => ({
  useLoginMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

const ADMIN_PAIR = {
  accessToken: 'a',
  refreshToken: 'r',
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

describe('/login', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearSession();
    replace.mockReset();
  });

  it('sends a signed-in admin straight on, keeping the next query', async () => {
    setSession(ADMIN_PAIR);
    render(<LoginPage />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/reports?status=OPEN'));
  });

  it('shows the form when signed out', async () => {
    const { findByText } = render(<LoginPage />);
    expect(await findByText('Sign in')).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });
});
