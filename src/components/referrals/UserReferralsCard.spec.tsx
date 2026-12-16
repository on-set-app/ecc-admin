import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setSession } from '@/stores/session';

import {
  ADMIN_SESSION,
  json,
  makeCode,
  makeRedemption,
  renderWithClient,
  stubAdminApi,
} from './testFixtures';
import { UserReferralsCard } from './UserReferralsCard';

vi.setConfig({ testTimeout: 20_000 });

const PERSONAL = makeCode({
  id: 'rc_p',
  code: '7KQ4M2XA',
  displayCode: 'ONSET-7KQ4M2XA',
  kind: 'PERSONAL',
  label: null,
  partnerName: null,
  ownerUserId: 'u_mona',
  ownerName: 'Mona Adel',
  maxUses: 6,
  usesCount: 2,
});

describe('<UserReferralsCard>', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    window.localStorage.clear();
    setSession(ADMIN_SESSION);
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("shows the user's code, who referred them, and their invitees", async () => {
    stubAdminApi(fetchMock, (url) =>
      url === '/referrals/users/u_mona'
        ? json({
            code: PERSONAL,
            referredBy: { userId: 'u_ref', name: 'Karim', codeId: 'rc_k', kind: 'PERSONAL' },
            invitees: [makeRedemption()],
          })
        : undefined,
    );
    renderWithClient(<UserReferralsCard userId="u_mona" />);

    expect(await screen.findByRole('link', { name: 'ONSET-7KQ4M2XA' })).toHaveAttribute(
      'href',
      '/referrals/codes/rc_p?code=7KQ4M2XA',
    );
    expect(screen.getByRole('link', { name: 'Karim' })).toHaveAttribute('href', '/users/u_ref');
    expect(screen.getByText('via their personal code')).toBeInTheDocument();
    expect(screen.getByText('Invited (1)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Omar Hassan' })).toHaveAttribute('href', '/users/u_1');
  });

  it('links a campaign referral to the code page', async () => {
    stubAdminApi(fetchMock, (url) =>
      url === '/referrals/users/u_new'
        ? json({
            code: null,
            referredBy: { userId: null, name: null, codeId: 'rc_c', kind: 'CAMPAIGN' },
            invitees: [],
          })
        : undefined,
    );
    renderWithClient(<UserReferralsCard userId="u_new" />);

    expect(await screen.findByRole('link', { name: 'Campaign code' })).toHaveAttribute(
      'href',
      '/referrals/codes/rc_c',
    );
    expect(screen.getByText('No code yet')).toBeInTheDocument();
    expect(screen.getByText('They have not invited anyone yet.')).toBeInTheDocument();
  });
});
