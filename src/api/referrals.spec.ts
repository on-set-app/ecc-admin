import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api';
import { makeCode } from '@/components/referrals/testFixtures';
import { isCodeTaken } from '@/lib/referrals';
import { setSession } from '@/stores/session';

import {
  codesQueryString,
  createCampaignCode,
  fetchRedemptions,
  findReferralCode,
  grantSeats,
  revokeReferralCode,
  updateReferralCode,
} from './referrals';

const API = 'http://localhost:3000/v1/admin/referrals';

const PAIR = {
  accessToken: 'access-1',
  refreshToken: 'refresh-1',
  expiresIn: 600,
  user: { id: 'adm-1', role: 'ADMIN' as const, roleConfirmed: true, locale: 'en' },
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('referrals API', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    window.localStorage.clear();
    setSession(PAIR);
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  const call = (i = 0) => {
    const [url, init] = fetchMock.mock.calls[i];
    return {
      url: String(url).replace(API, ''),
      method: init?.method ?? 'GET',
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    };
  };

  it('builds the codes query: filters, trimmed search, cursor and limit', () => {
    expect(codesQueryString({})).toBe('limit=50');
    expect(
      codesQueryString({ kind: 'CAMPAIGN', status: 'PAUSED', q: '  auc ' }, 'cur-2', 100),
    ).toBe('kind=CAMPAIGN&status=PAUSED&q=auc&cursor=cur-2&limit=100');
  });

  it('creates a campaign code and surfaces REFERRAL_CODE_TAKEN as an ApiError', async () => {
    fetchMock.mockResolvedValueOnce(
      json(409, {
        type: 'urn:onset:error:REFERRAL_CODE_TAKEN',
        code: 'REFERRAL_CODE_TAKEN',
        status: 409,
        title: 'Referral code taken',
      }),
    );
    const err = await createCampaignCode({ code: 'AUC-THEATRE', label: 'AUC', maxUses: 10 }).catch(
      (e: unknown) => e,
    );
    expect(call()).toEqual({
      url: '/codes',
      method: 'POST',
      body: { code: 'AUC-THEATRE', label: 'AUC', maxUses: 10 },
    });
    expect(err).toBeInstanceOf(ApiError);
    expect(isCodeTaken(err)).toBe(true);
  });

  it('patches, revokes, pages redemptions and grants seats on the contract paths', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(json(200, makeCode())));
    await updateReferralCode('rc/1', { status: 'PAUSED' });
    await revokeReferralCode('rc_1', { suspendUsers: true, reason: 'Leaked publicly' });
    await fetchRedemptions('rc_1', 'cur 2');
    await grantSeats({ allTalents: true, seats: 2 });
    await grantSeats({ userId: 'u_9', seats: 5 });

    expect(call(0)).toEqual({ url: '/codes/rc%2F1', method: 'PATCH', body: { status: 'PAUSED' } });
    expect(call(1)).toEqual({
      url: '/codes/rc_1/revoke',
      method: 'POST',
      body: { suspendUsers: true, reason: 'Leaked publicly' },
    });
    expect(call(2)).toEqual({
      url: '/codes/rc_1/redemptions?cursor=cur%202',
      method: 'GET',
      body: undefined,
    });
    expect(call(3)).toEqual({
      url: '/seat-grants',
      method: 'POST',
      body: { allTalents: true, seats: 2 },
    });
    expect(call(4).body).toEqual({ userId: 'u_9', seats: 5 });
  });

  describe('findReferralCode (no GET-by-id in the contract)', () => {
    it('finds the row by searching for the hinted code', async () => {
      const wanted = makeCode({ id: 'rc_7', kind: 'PERSONAL', code: '7KQ4M2XA' });
      fetchMock.mockResolvedValueOnce(
        json(200, { items: [makeCode({ id: 'rc_x' }), wanted], nextCursor: null }),
      );
      await expect(findReferralCode('rc_7', '7KQ4M2XA')).resolves.toEqual(wanted);
      expect(call().url).toBe('/codes?q=7KQ4M2XA&limit=100');
    });

    it('without a hint pages through campaign codes until it finds the id', async () => {
      const wanted = makeCode({ id: 'rc_9' });
      fetchMock
        .mockResolvedValueOnce(json(200, { items: [makeCode({ id: 'rc_1' })], nextCursor: 'c2' }))
        .mockResolvedValueOnce(json(200, { items: [wanted], nextCursor: 'c3' }));
      await expect(findReferralCode('rc_9')).resolves.toEqual(wanted);
      expect(call(0).url).toBe('/codes?kind=CAMPAIGN&limit=100');
      expect(call(1).url).toBe('/codes?kind=CAMPAIGN&cursor=c2&limit=100');
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('resolves null when the list runs out', async () => {
      fetchMock.mockImplementation(() =>
        Promise.resolve(json(200, { items: [], nextCursor: null })),
      );
      await expect(findReferralCode('rc_404', 'NOPE')).resolves.toBeNull();
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });
});
