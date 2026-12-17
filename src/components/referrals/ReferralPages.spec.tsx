import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setSession } from '@/stores/session';

import { ReferralCodeDetailPage } from './ReferralCodeDetailPage';
import { ReferralCodesPage } from './ReferralCodesPage';
import { activeReferralsTab } from './ReferralsTabs';
import {
  ADMIN_SESSION,
  errorJson,
  json,
  makeCode,
  makeRedemption,
  renderWithClient,
  stubAdminApi,
  writesOf,
} from './testFixtures';

const router = { push: vi.fn(), replace: vi.fn() };
let pathname = '/referrals';
let params = new URLSearchParams();
let routeParams: Record<string, string> = {};
vi.mock('next/navigation', () => ({
  usePathname: () => pathname,
  useRouter: () => router,
  useSearchParams: () => params,
  useParams: () => routeParams,
}));
vi.mock('react-hot-toast', () => ({
  default: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    promise: (p: Promise<unknown>) => p,
  }),
}));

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
  qualifiedCount: 1,
  flaggedCount: 1,
});
const CAMPAIGN = makeCode({ id: 'rc_c', status: 'PAUSED' });

describe('activeReferralsTab', () => {
  it('puts a code page under Codes', () => {
    expect(activeReferralsTab('/referrals/codes/rc_1')).toBe('/referrals');
    expect(activeReferralsTab('/referrals/seat-grants')).toBe('/referrals/seat-grants');
    expect(activeReferralsTab('/referrals/settings')).toBe('/referrals/settings');
  });
});

describe('referral pages', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    window.localStorage.clear();
    setSession(ADMIN_SESSION);
    fetchMock.mockReset();
    router.push.mockReset();
    router.replace.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    pathname = '/referrals';
    params = new URLSearchParams();
    routeParams = {};
  });
  afterEach(() => vi.unstubAllGlobals());

  describe('<ReferralCodesPage>', () => {
    it('lists codes, pages with a cursor, and pauses/resumes', async () => {
      stubAdminApi(fetchMock, (url, init) => {
        if (url === '/referrals/codes/rc_c' && init?.method === 'PATCH') {
          return json({ ...CAMPAIGN, status: 'ACTIVE' });
        }
        if (url === '/referrals/codes?limit=50') {
          return json({ items: [PERSONAL], nextCursor: 'c2' });
        }
        if (url === '/referrals/codes?cursor=c2&limit=50') {
          return json({ items: [CAMPAIGN], nextCursor: null });
        }
        return undefined;
      });
      const user = userEvent.setup();
      renderWithClient(<ReferralCodesPage />);

      const personalRow = (await screen.findByText('ONSET-7KQ4M2XA')).closest('tr')!;
      expect(within(personalRow).getByText('2 / 6')).toBeInTheDocument();
      expect(within(personalRow).getByText('Personal')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Load more' }));
      const campaignRow = (await screen.findByText('ONSET-AUCTHEATRE')).closest('tr')!;
      expect(within(campaignRow).getByText('Paused')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();

      await user.click(within(campaignRow).getByRole('button', { name: /Resume/ }));
      await user.click(await screen.findByRole('button', { name: 'Resume' }));
      await waitFor(() =>
        expect(writesOf(fetchMock)).toEqual([
          { method: 'PATCH', url: '/referrals/codes/rc_c', body: { status: 'ACTIVE' } },
        ]),
      );
      // Presses on row buttons never open the row.
      expect(router.push).not.toHaveBeenCalled();
    });

    it('reads filters from the URL and writes changes back to it', async () => {
      params = new URLSearchParams('kind=CAMPAIGN&q=auc');
      stubAdminApi(fetchMock, (url) =>
        url === '/referrals/codes?kind=CAMPAIGN&q=auc&limit=50'
          ? json({ items: [], nextCursor: null })
          : undefined,
      );
      const user = userEvent.setup();
      renderWithClient(<ReferralCodesPage />);

      expect(await screen.findByText('No code matches.')).toBeInTheDocument();
      const search = screen.getByPlaceholderText('Code, label, partner, or owner');
      await user.clear(search);
      await user.type(search, 'theatre{Enter}');
      expect(router.replace).toHaveBeenCalledWith('/referrals?kind=CAMPAIGN&q=theatre');
    });
  });

  describe('<ReferralCodeDetailPage>', () => {
    it('shows the stats and who joined, reading the code by id', async () => {
      routeParams = { id: 'rc_p' };
      stubAdminApi(fetchMock, (url) => {
        if (url === '/referrals/codes/rc_p') return json(PERSONAL);
        if (url === '/referrals/codes/rc_p/redemptions') {
          return json({
            items: [
              makeRedemption({ qualifiedAt: '2026-12-17T09:00:00.000Z' }),
              makeRedemption({
                id: 'rd_2',
                userId: 'u_2',
                userName: 'Self Ref',
                flagged: true,
                suspended: true,
              }),
            ],
            nextCursor: null,
          });
        }
        return undefined;
      });
      renderWithClient(<ReferralCodeDetailPage />);

      expect(await screen.findByTestId('code-title')).toHaveTextContent('ONSET-7KQ4M2XA');
      expect(screen.getByTestId('stat-seats')).toHaveTextContent('2/ 6');
      expect(screen.getByText('https://on-set.app/i/7KQ4M2XA')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Mona Adel' })).toHaveAttribute(
        'href',
        '/users/u_mona',
      );

      const flaggedRow = (await screen.findByRole('link', { name: 'Self Ref' })).closest('tr')!;
      expect(within(flaggedRow).getByText('Flagged')).toBeInTheDocument();
      expect(within(flaggedRow).getByText('Suspended')).toBeInTheDocument();
      const qualifiedRow = screen.getByRole('link', { name: 'Omar Hassan' }).closest('tr')!;
      expect(within(qualifiedRow).queryByText('Not yet')).not.toBeInTheDocument();
    });

    it('shows the 404 and still lists who joined when the code cannot be loaded', async () => {
      routeParams = { id: 'rc_gone' };
      stubAdminApi(fetchMock, (url) => {
        if (url === '/referrals/codes/rc_gone') {
          return errorJson(404, 'NOT_FOUND', 'Referral code not found');
        }
        if (url === '/referrals/codes/rc_gone/redemptions') {
          return json({ items: [makeRedemption()], nextCursor: null });
        }
        return undefined;
      });
      renderWithClient(<ReferralCodeDetailPage />);

      expect(await screen.findByText('Could not load this code')).toBeInTheDocument();
      expect(screen.getByText('Referral code not found')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /All codes/ })).toHaveAttribute('href', '/referrals');
      expect(await screen.findByRole('link', { name: 'Omar Hassan' })).toBeInTheDocument();
    });
  });
});
