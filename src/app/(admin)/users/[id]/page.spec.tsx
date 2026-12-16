import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createQueryClient } from '@/lib/queryClient';
import type { AdminUserDetail } from '@/shared';

import UserDetailPage from './page';

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'u-mona' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock('react-hot-toast', () => ({
  default: { promise: (p: Promise<unknown>) => p, success: vi.fn(), error: vi.fn() },
}));

const API = 'http://localhost:3000/v1/admin/users/u-mona';

const NO_HIDE = { hiddenAt: null, hiddenReason: null, hiddenBy: null };

const TALENT_DETAIL: AdminUserDetail = {
  user: {
    id: 'u-mona',
    role: 'TALENT',
    phone: '+201000000001',
    email: null,
    fullName: 'Mona Adel',
    displayName: 'Mona Adel',
    verified: true,
    createdAt: '2026-11-01T00:00:00.000Z',
    deletedAt: null,
    suspendedAt: null,
    suspensionReason: null,
  },
  talentProfile: {
    id: 'tp-mona',
    displayName: 'Mona Adel',
    stageName: null,
    slug: null,
    city: 'Cairo',
    governorate: 'Cairo',
    categories: ['MODEL', 'VOICE_OVER', 'ACTOR'],
    dob: '1995-05-05T00:00:00.000Z',
    visibility: 'PUBLIC',
    ...NO_HIDE,
  },
  producerProfile: null,
  media: [],
  latestVerificationStatus: null,
  counts: {
    projects: 0,
    applications: 0,
    bookings: 0,
    ratingsReceived: 0,
    reportsFiled: 0,
    reportsReceived: 0,
  },
  recent: {
    reportsReceived: [],
    reportsFiled: [],
    verifications: [],
    projects: [],
    applications: [],
    bookings: [],
  },
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const fetchMock = vi.fn<typeof fetch>();

function serve(detail: AdminUserDetail) {
  fetchMock.mockImplementation(async (input) =>
    String(input) === API ? json(detail) : json({ title: 'Not found' }, 404),
  );
}

function renderPage() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <UserDetailPage />
    </QueryClientProvider>,
  );
}

describe('/users/[id]', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("labels a talent's categories with the set 3 types, in picker order", async () => {
    serve(TALENT_DETAIL);
    renderPage();

    await screen.findByTestId('user-name');
    const tags = screen.getAllByTestId('talent-category');
    expect(tags.map((t) => t.textContent)).toEqual([
      'Actor',
      'Voice acting',
      'Modeling (any type)',
    ]);
  });
});
