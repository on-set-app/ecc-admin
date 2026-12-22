import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createQueryClient } from '@/lib/queryClient';
import type { AdminUserDetail } from '@/shared';
import { PRODUCER_ACCOUNT_TYPE_TAXONOMY_SEED as SEED } from '@/shared/taxonomy/producer-account-types';

import UserDetailPage from './page';

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'u-mona' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock('react-hot-toast', () => ({
  default: { promise: (p: Promise<unknown>) => p, success: vi.fn(), error: vi.fn() },
}));

const API = 'http://localhost:3000/v1/admin/users/u-mona';
const ACCOUNT_TYPES_API = 'http://localhost:3000/v1/admin/producer-account-types';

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

const PRODUCER_DETAIL: AdminUserDetail = {
  ...TALENT_DETAIL,
  user: { ...TALENT_DETAIL.user, role: 'PRODUCER', fullName: 'Omar Said' },
  talentProfile: null,
  producerProfile: {
    id: 'pp-nile',
    companyName: 'Nile Films',
    companyType: 'production_company',
    city: 'Cairo',
    governorate: 'Cairo',
    verified: true,
    canSearchTalent: true,
    firstProjectApprovedAt: null,
    ratingAvg: null,
    ratingCount: 0,
    entityType: 'COMPANY',
    verificationSummary: {
      state: 'APPROVED',
      approvedAt: '2026-11-10T00:00:00.000Z',
      expiresAt: '2027-11-10T00:00:00.000Z',
      missingKinds: [],
    },
    ...NO_HIDE,
    accountGroup: 'PRODUCTION_COMPANY',
    accountTypeKey: 'MEDIA_PRODUCTION_HOUSE',
    contactName: 'Omar Said',
    jobTitle: 'Head of production',
    about: 'Short films and ads.',
    socialLinks: [{ platform: 'LINKEDIN', url: 'https://www.linkedin.com/company/nile-films' }],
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
  fetchMock.mockImplementation(async (input) => {
    const url = String(input);
    if (url === API) return json(detail);
    if (url === ACCOUNT_TYPES_API) return json(SEED);
    return json({ title: 'Not found' }, 404);
  });
}

const accountTypeReads = () =>
  fetchMock.mock.calls.filter(([input]) => String(input) === ACCOUNT_TYPES_API).length;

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
    // A talent has no producer account to label.
    expect(accountTypeReads()).toBe(0);
  });

  it('lists a general report the user filed, which has no subject id (UX phase B8)', async () => {
    serve({
      ...TALENT_DETAIL,
      recent: {
        ...TALENT_DETAIL.recent,
        reportsFiled: [
          {
            id: 'r-general',
            subjectType: 'GENERAL',
            subjectId: null,
            reason: 'SUSPICIOUS_CASTING',
            notes: 'A casting call asked me to pay.',
            flagged: false,
            status: 'OPEN',
            priority: 'HIGH',
            createdAt: '2026-12-21T10:00:00.000Z',
            resolvedAt: null,
            resolutionNote: null,
          },
        ],
      },
    });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('tab', { name: 'Reports filed (1)' }));
    const row = (await screen.findByText('Suspicious casting')).closest('tr')!;
    expect(within(row).getByText('General concern')).toBeInTheDocument();
    expect(row).not.toHaveTextContent('null');
  });

  it("shows a producer's account, contact person, about, links and business verification", async () => {
    serve(PRODUCER_DETAIL);
    renderPage();

    const card = await screen.findByTestId('profile-card');
    // The type's label comes from the admin list ("Media Production House").
    await waitFor(() =>
      expect(within(card).getByTestId('producer-account-type')).toHaveTextContent(
        'Production company · Media Production House',
      ),
    );
    expect(within(card).getByText('Head of production')).toBeInTheDocument();
    expect(within(card).getByTestId('producer-about')).toHaveTextContent('Short films and ads.');
    expect(within(card).getByRole('link', { name: 'LinkedIn' })).toHaveAttribute(
      'href',
      'https://www.linkedin.com/company/nile-films',
    );
    const entity = within(card).getByText('Entity').closest('.ant-descriptions-item-label')!;
    expect(entity.nextElementSibling).toHaveTextContent('Company');
    expect(within(card).getByTestId('producer-case-summary')).toHaveTextContent('Approved');
    expect(accountTypeReads()).toBe(1);
    // An API that predates UX phase B3b sends no country or portfolio.
    expect(within(card).queryByText('Country')).toBeNull();
    expect(within(card).queryByTestId('producer-portfolio')).toBeNull();
  });

  it("shows a producer's country and portfolio links (UX phase B3b)", async () => {
    serve({
      ...PRODUCER_DETAIL,
      producerProfile: {
        ...PRODUCER_DETAIL.producerProfile!,
        country: 'AE',
        governorate: 'Dubai',
        city: 'Dubai',
        portfolioLinks: ['https://vimeo.com/nilefilms', 'https://nilefilms.example/work'],
      },
    });
    renderPage();

    const card = await screen.findByTestId('profile-card');
    const country = within(card).getByText('Country').closest('.ant-descriptions-item-label')!;
    expect(country.nextElementSibling).toHaveTextContent('United Arab Emirates (AE)');
    const portfolio = within(card).getByTestId('producer-portfolio');
    expect(
      within(portfolio).getByRole('link', { name: 'https://vimeo.com/nilefilms' }),
    ).toHaveAttribute('href', 'https://vimeo.com/nilefilms');
    expect(within(portfolio).getAllByRole('link')).toHaveLength(2);
  });

  it("labels a talent's visibility as stored, the new value included (UX phase B3a)", async () => {
    serve({
      ...TALENT_DETAIL,
      talentProfile: { ...TALENT_DETAIL.talentProfile!, visibility: 'VERIFIED_PRODUCERS' },
    });
    renderPage();

    const card = await screen.findByTestId('profile-card');
    expect(within(card).getByText('Verified producers only')).toBeInTheDocument();
  });
});
