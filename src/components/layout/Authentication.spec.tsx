import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { clearSession, setSession } from '@/stores/session';

import { Authentication } from './Authentication';

const replace = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  usePathname: () => '/projects',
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

describe('<Authentication>', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearSession();
    replace.mockReset();
  });

  it('renders children for an admin session', async () => {
    setSession(ADMIN_PAIR);

    render(
      <Authentication>
        <div>secret queue</div>
      </Authentication>,
    );

    expect(await screen.findByText('secret queue')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it('redirects to /login (remembering where it was) when there is no session', async () => {
    render(
      <Authentication>
        <div>secret queue</div>
      </Authentication>,
    );

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/login?next=%2Fprojects'));
    expect(screen.queryByText('secret queue')).not.toBeInTheDocument();
  });

  it('treats a non-admin session as signed out', async () => {
    setSession({ ...ADMIN_PAIR, user: { ...ADMIN_PAIR.user, role: 'TALENT' } });

    render(
      <Authentication>
        <div>secret queue</div>
      </Authentication>,
    );

    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(screen.queryByText('secret queue')).not.toBeInTheDocument();
  });
});
