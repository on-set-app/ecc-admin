import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { format } from 'date-fns';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CALENDAR_DATE_FMT } from '@/lib/dates';
import { createQueryClient } from '@/lib/queryClient';
import type { AdminProjectReviewView, ProjectView, RoleView } from '@/shared';
import { PRODUCER_ACCOUNT_TYPE_TAXONOMY_SEED as SEED } from '@/shared/taxonomy/producer-account-types';
import { PROJECT_TYPE_TAXONOMY_SEED as PROJECT_TYPES } from '@/shared/taxonomy/project-type-seed';

import ProjectReviewPage from './page';

const { push, toastError } = vi.hoisted(() => ({ push: vi.fn(), toastError: vi.fn() }));

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'p1' }),
  useRouter: () => ({ push, replace: vi.fn() }),
}));
// Run the page's own error formatter the way react-hot-toast would.
vi.mock('react-hot-toast', () => ({
  default: {
    promise: (p: Promise<unknown>, msgs: { error: (e: unknown) => string }) =>
      p.catch((e: unknown) => {
        toastError(msgs.error(e));
        throw e;
      }),
    success: vi.fn(),
    error: vi.fn(),
  },
}));
vi.mock('@/lib/sound', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/sound')>()),
  playCue: vi.fn(),
}));

const API = 'http://localhost:3000/v1/admin/projects/p1';
const ACCOUNT_TYPES_API = 'http://localhost:3000/v1/admin/producer-account-types';
const PROJECT_TYPES_API = 'http://localhost:3000/v1/admin/project-types';

/** The calendar day the reviewer's browser shows for a timestamp, whatever its time zone. */
const localDay = (iso: string) => format(new Date(iso), CALENDAR_DATE_FMT);

const PROJECT: ProjectView = {
  id: 'p1',
  producerId: 'pp-nile',
  title: 'Crossroads',
  type: 'FILM',
  typeKey: 'FILM',
  description: 'A feature shot in Cairo.',
  city: 'Cairo',
  governorate: 'Cairo',
  addressLine: null,
  coverUrl: null,
  shootStart: null,
  shootEnd: null,
  shootMode: 'RANGE',
  shootDays: [],
  applyDeadline: null,
  lat: null,
  lng: null,
  status: 'PENDING_REVIEW',
  rolesFrozen: false,
  canAddRoles: false,
  moderatedAt: null,
  moderatedBy: null,
  closedAt: null,
  firstPublishedAt: null,
  rejectionReason: null,
  hiddenAt: null,
  hiddenReason: null,
  roles: [],
  createdAt: '2026-12-10T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
};

const ROLE: RoleView = {
  id: 'r1',
  projectId: 'p1',
  title: 'Runway walker',
  headcount: 2,
  gender: null,
  ageMin: null,
  ageMax: null,
  heightMinCm: null,
  heightMaxCm: null,
  weightMinKg: null,
  weightMaxKg: null,
  category: 'MODEL',
  categories: ['MODEL', 'FASHION_MODEL'],
  requiredSkills: [],
  preferredSkills: [],
  ageGroup: null,
  dialects: [],
  payStatus: 'UNPAID',
  payAmountEgp: null,
  description: '',
  closedAt: null,
  autoClosedAt: null,
  createdAt: '2026-12-10T10:00:00.000Z',
};

function review(
  overrides: Partial<AdminProjectReviewView['producer']> = {},
): AdminProjectReviewView {
  return {
    project: PROJECT,
    producer: {
      id: 'pp-nile',
      companyName: 'Nile Films',
      companyType: 'studio',
      city: 'Cairo',
      governorate: 'Cairo',
      verified: false,
      verificationStatus: 'PENDING',
      entityType: 'COMPANY',
      verificationSummary: {
        state: 'PENDING',
        approvedAt: null,
        expiresAt: null,
        missingKinds: [],
      },
      fullName: 'Omar Said',
      phone: null,
      accountCreatedAt: '2026-11-01T00:00:00.000Z',
      accountAgeDays: 45,
      projectCounts: { total: 1, published: 0, rejected: 0, pendingReview: 1 },
      accountGroup: 'PRODUCTION_COMPANY',
      accountTypeKey: 'MEDIA_PRODUCTION_HOUSE',
      contactName: 'Omar Said',
      jobTitle: 'Head of production',
      about: null,
      socialLinks: [],
      ...overrides,
    },
    signals: {
      flags: [],
      producerIsNew: false,
      producerUnverified: true,
      producerHasRejections: false,
    },
    review: { edited: false, lastApprovedAt: null, changes: [] },
    hidden: { hiddenAt: null, hiddenReason: null, hiddenBy: null },
    moderator: null,
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const fetchMock = vi.fn<typeof fetch>();

function serve(view: AdminProjectReviewView, approve: () => Response) {
  fetchMock.mockImplementation(async (input, init) => {
    const url = String(input);
    if ((init?.method ?? 'GET') === 'GET' && url === API) return json(view);
    if ((init?.method ?? 'GET') === 'GET' && url === ACCOUNT_TYPES_API) return json(SEED);
    if ((init?.method ?? 'GET') === 'GET' && url === PROJECT_TYPES_API) {
      return json({ ...PROJECT_TYPES, revision: 3 });
    }
    if (init?.method === 'POST' && url === `${API}/approve`) return approve();
    return json({ title: 'Not found' }, 404);
  });
}

function renderPage() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <ProjectReviewPage />
    </QueryClientProvider>,
  );
}

async function approveProject() {
  await userEvent.click(await screen.findByRole('button', { name: /approve/i }));
  await userEvent.click(await screen.findByRole('button', { name: 'Approve & publish' }));
}

describe('/projects/[id]', () => {
  beforeEach(() => {
    push.mockReset();
    toastError.mockReset();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("labels a role's categories with the set 3 talent types", async () => {
    serve({ ...review(), project: { ...PROJECT, roles: [ROLE] } }, () => json({}));
    renderPage();

    const row = (await screen.findByText('Runway walker')).closest('tr')!;
    expect(
      within(row)
        .getAllByTestId('talent-category')
        .map((t) => t.textContent),
    ).toEqual(['Fashion / Editorial Modeling', 'Modeling (any type)']);
  });

  it("names the project's type, and a type change since approval, from the type list", async () => {
    serve(
      {
        ...review(),
        project: { ...PROJECT, type: 'SHORT_FILM', typeKey: 'SHORT_FILM' },
        review: {
          edited: true,
          lastApprovedAt: '2026-12-01T10:00:00.000Z',
          changes: [{ field: 'typeKey', before: 'FILM', after: 'SHORT_FILM' }],
        },
      },
      () => json({}),
    );
    renderPage();

    await waitFor(() => expect(screen.getByTestId('project-type')).toHaveTextContent('Short film'));
    const diff = within(screen.getByTestId('rereview-card'));
    expect(diff.getByText('Type')).toBeInTheDocument();
    expect(diff.getByTestId('review-before')).toHaveTextContent('Feature film');
  });

  it("shows the producer's entity type and business verification", async () => {
    serve(
      review({
        entityType: 'INDIVIDUAL',
        verificationSummary: {
          state: 'REJECTED',
          approvedAt: null,
          expiresAt: null,
          // Only the national ID is required; the passport is optional (owner, 2026-12-17).
          missingKinds: ['NATIONAL_ID'],
        },
      }),
      () => json({}),
    );
    renderPage();

    const card = await screen.findByTestId('producer-card');
    expect(within(card).getByText('Individual')).toBeInTheDocument();
    expect(within(card).getByText('Rejected')).toBeInTheDocument();
    expect(within(card).getByText('Still needs: National ID')).toBeInTheDocument();
    expect(within(card).queryByText(/Passport/)).not.toBeInTheDocument();
    // Never live and not approved: the first publish will be refused.
    expect(screen.getByTestId('verification-gate')).toHaveTextContent(
      "Producer's business verification: Rejected",
    );
  });

  it("shows the producer's account type, contact person, about and links", async () => {
    serve(
      review({
        about: 'Short films and ads.',
        socialLinks: [{ platform: 'LINKEDIN', url: 'https://www.linkedin.com/company/nile-films' }],
      }),
      () => json({}),
    );
    renderPage();

    const card = await screen.findByTestId('producer-card');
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
  });

  it('does not warn on a first publish once the producer is approved', async () => {
    // Inside the renewal window: still approved, with the next cycle's ID listed.
    const approvedAt = '2025-12-20T09:30:00.000Z';
    const expiresAt = '2026-12-20T09:30:00.000Z';
    serve(
      review({
        verified: true,
        verificationSummary: {
          state: 'APPROVED',
          approvedAt,
          expiresAt,
          missingKinds: ['REPRESENTATIVE_ID'],
        },
      }),
      () => json({}),
    );
    renderPage();

    const card = await screen.findByTestId('producer-card');
    expect(PROJECT.firstPublishedAt).toBeNull();
    expect(within(card).getByText('Approved')).toBeInTheDocument();
    expect(
      within(card).getByText(`Approved ${localDay(approvedAt)} · expires ${localDay(expiresAt)}`),
    ).toBeInTheDocument();
    expect(within(card).getByText("Renewal still needs: Representative's ID")).toBeInTheDocument();
    expect(screen.queryByTestId('verification-gate')).not.toBeInTheDocument();
  });

  it('does not warn when the project was live before, even with an expired producer', async () => {
    const approvedAt = '2025-01-01T00:00:00.000Z';
    const expiresAt = '2026-01-01T00:00:00.000Z';
    serve(
      {
        ...review({
          verificationSummary: {
            state: 'EXPIRED',
            approvedAt,
            expiresAt,
            // An ended approval lists only the ID to renew with.
            missingKinds: ['REPRESENTATIVE_ID'],
          },
        }),
        project: { ...PROJECT, firstPublishedAt: '2025-02-01T00:00:00.000Z' },
      },
      () => json({}),
    );
    renderPage();

    const card = await screen.findByTestId('producer-card');
    expect(within(card).getByText('Expired')).toBeInTheDocument();
    expect(
      within(card).getByText(`Approved ${localDay(approvedAt)} · expired ${localDay(expiresAt)}`),
    ).toBeInTheDocument();
    expect(within(card).getByText("Still needs: Representative's ID")).toBeInTheDocument();
    expect(screen.queryByTestId('verification-gate')).not.toBeInTheDocument();
  });

  it('explains a 409 PRODUCER_VERIFICATION_REQUIRED instead of calling it a race', async () => {
    serve(review(), () =>
      json(
        {
          type: 'urn:onset:error:PRODUCER_VERIFICATION_REQUIRED',
          code: 'PRODUCER_VERIFICATION_REQUIRED',
          status: 409,
          title: 'Producer verification required',
          detail:
            "This project has never been live, and its producer's business verification is PENDING.",
          params: { state: 'PENDING' },
          requestId: 'req-1',
        },
        409,
      ),
    );
    renderPage();
    await approveProject();

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    const message = toastError.mock.calls[0][0] as string;
    expect(message).toContain("producer's business verification is pending");
    expect(message).not.toMatch(/another decision landed first/);
    expect(push).not.toHaveBeenCalled();
  });

  it('still names the race on PROJECT_INVALID_TRANSITION', async () => {
    serve(review(), () =>
      json(
        {
          code: 'PROJECT_INVALID_TRANSITION',
          status: 409,
          title: 'Project was already decided',
        },
        409,
      ),
    );
    renderPage();
    await approveProject();

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        'This project is no longer pending review — another decision landed first.',
      ),
    );
  });
});
