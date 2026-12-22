import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { App as AntdApp } from 'antd';
import type { ReactElement } from 'react';
import type { vi } from 'vitest';

import { createQueryClient } from '@/lib/queryClient';
import type { AdminReferralCode, AdminReferralRedemption, ReferralSettings } from '@/lib/referrals';

// Contract-shaped rows and render/fetch helpers for the referral specs
// (CONTRACT.md §2, §7). Not a spec itself: vitest only runs *.spec.* files.

export function makeCode(overrides: Partial<AdminReferralCode> = {}): AdminReferralCode {
  return {
    id: 'rc_1',
    code: 'AUCTHEATRE',
    displayCode: 'ONSET-AUCTHEATRE',
    kind: 'CAMPAIGN',
    status: 'ACTIVE',
    label: 'AUC theatre',
    partnerName: 'AUC Theatre',
    ownerUserId: null,
    ownerName: null,
    maxUses: 100,
    usesCount: 3,
    qualifiedCount: 1,
    flaggedCount: 0,
    expiresAt: null,
    createdAt: '2026-12-16T10:00:00.000Z',
    ...overrides,
  };
}

export function makeRedemption(
  overrides: Partial<AdminReferralRedemption> = {},
): AdminReferralRedemption {
  return {
    id: 'rd_1',
    userId: 'u_1',
    userName: 'Omar Hassan',
    email: 'omar@example.com',
    redeemedAt: '2026-12-16T10:00:00.000Z',
    qualifiedAt: null,
    flagged: false,
    suspended: false,
    ...overrides,
  };
}

export const SETTINGS_OFF: ReferralSettings = {
  talentReferralRequired: false,
  referralsPaused: false,
  referralsPausedMessage: null,
};

/**
 * Wait options for anything that comes out of an antd Form submit: a validation message,
 * or the request a valid form sends. antd validates asynchronously. rc-field-form clears the
 * field's errors when validation starts, runs async-validator in a promise, applies the new
 * meta on the next animation frame, and the error list re-renders after its own debounce
 * timer. Each step is a separate task on the event loop. Alone it takes a few ms. Under a full
 * parallel `vitest run` the workers share the CPU, and the chain once took longer than
 * Testing Library's 1 s default (CodeFormModal's "At least 4"). 5 s leaves room for that and
 * still fails fast when the message never shows up.
 */
export const FORM_SUBMIT_WAIT = { timeout: 5_000 } as const;

export const ADMIN_SESSION = {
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

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

export function errorJson(status: number, code: string, title: string): Response {
  return json({ type: `urn:onset:error:${code}`, code, status, title, requestId: 'req-1' }, status);
}

/** Renders with a fresh query client and antd's App context, as the app does. */
export function renderWithClient(ui: ReactElement): QueryClient {
  const client = createQueryClient();
  render(
    <QueryClientProvider client={client}>
      <AntdApp>{ui}</AntdApp>
    </QueryClientProvider>,
  );
  return client;
}

type Route = (url: string, init: RequestInit | undefined) => Response | undefined;

/**
 * A fetch stub for the admin API: each route sees the path after /v1/admin
 * and answers, or passes. Unanswered calls fail the test loudly.
 */
export function stubAdminApi(fetchMock: ReturnType<typeof vi.fn<typeof fetch>>, route: Route) {
  fetchMock.mockImplementation(async (input, init) => {
    const url = String(input).replace(ADMIN_API, '');
    const response = route(url, init);
    if (!response) throw new Error(`Unexpected ${init?.method ?? 'GET'} ${url}`);
    return response;
  });
}

export const ADMIN_API = 'http://localhost:3000/v1/admin';

/** The non-GET calls made so far, as { method, url, body }. */
export function writesOf(fetchMock: ReturnType<typeof vi.fn<typeof fetch>>) {
  return fetchMock.mock.calls
    .filter(([, init]) => (init?.method ?? 'GET') !== 'GET')
    .map(([url, init]) => ({
      method: init?.method,
      url: String(url).replace(ADMIN_API, ''),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    }));
}
