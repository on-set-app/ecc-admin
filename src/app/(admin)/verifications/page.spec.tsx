import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createQueryClient } from '@/lib/queryClient';
import type { AdminVerificationProfile, AdminVerificationView, VerificationStatus } from '@/shared';

import VerificationsPage from './page';

// The page reads ?status= through useSearchParams; read it back from the
// location so a test can move the URL the way back/forward would.
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock('react-hot-toast', () => ({
  default: { promise: (p: Promise<unknown>) => p, success: vi.fn(), error: vi.fn() },
}));
vi.mock('@/lib/sound', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/sound')>()),
  playCue: vi.fn(),
}));

const API = 'http://localhost:3000/v1/admin/verifications';

// Summaries as the backend's summarize() would compute them for each fixture.
const NILE: AdminVerificationProfile = {
  kind: 'PRODUCER',
  id: 'pp-nile',
  displayName: 'Nile Films',
  photoUrl: null,
  dob: null,
  entityType: 'COMPANY',
  // The representative's ID and the optional registry and tax card are filed and pending.
  verificationSummary: { state: 'PENDING', approvedAt: null, expiresAt: null, missingKinds: [] },
  accountGroup: 'PRODUCTION_COMPANY',
  accountTypeKey: 'MEDIA_PRODUCTION_HOUSE',
  contactName: 'Omar Said',
  jobTitle: 'Producer',
};
const DELTA: AdminVerificationProfile = {
  kind: 'PRODUCER',
  id: 'pp-delta',
  displayName: 'Delta Ads',
  photoUrl: null,
  dob: null,
  entityType: 'COMPANY',
  // Representative's ID rejected earlier; the optional tax card is pending and no
  // registry is filed. Only the ID is missing (owner, 2026-12-17).
  verificationSummary: {
    state: 'REJECTED',
    approvedAt: null,
    expiresAt: null,
    missingKinds: ['REPRESENTATIVE_ID'],
  },
  accountGroup: 'AGENCY',
  accountTypeKey: 'ADVERTISING_AGENCY',
  contactName: null,
  jobTitle: null,
};
const SARA: AdminVerificationProfile = {
  kind: 'PRODUCER',
  id: 'pp-sara',
  displayName: 'Sara Productions',
  photoUrl: null,
  dob: null,
  entityType: 'INDIVIDUAL',
  // Her national ID is filed (through Didit) and pending.
  verificationSummary: { state: 'PENDING', approvedAt: null, expiresAt: null, missingKinds: [] },
  accountGroup: 'INDEPENDENT',
  accountTypeKey: 'PRODUCER',
  contactName: null,
  jobTitle: null,
};
const MONA: AdminVerificationProfile = {
  kind: 'TALENT',
  id: 'tp-mona',
  displayName: 'Mona Adel',
  photoUrl: null,
  dob: '1995-05-05',
  entityType: null,
  verificationSummary: null,
  accountGroup: null,
  accountTypeKey: null,
  contactName: null,
  jobTitle: null,
};

// UX phase B7: a child's profile managed by the account holder, whose own ID is under review.
const LAYLA: AdminVerificationProfile = {
  ...MONA,
  id: 'tp-layla',
  displayName: 'Layla Hassan',
  dob: '2016-03-04',
  guardianManaged: true,
  guardianName: 'Hoda Hassan',
};

const talent = (n: number): AdminVerificationProfile => ({
  ...MONA,
  id: `tp-${n}`,
  displayName: `Talent ${String(n).padStart(2, '0')}`,
});

let filed = 0;
function verification(
  id: string,
  userId: string,
  profile: AdminVerificationProfile,
  overrides: Partial<AdminVerificationView> = {},
): AdminVerificationView {
  filed += 1;
  return {
    id,
    kind: profile.kind === 'TALENT' ? 'NATIONAL_ID' : 'COMMERCIAL_REGISTRY',
    provider: 'MANUAL',
    providerEnvironment: null,
    providerStatus: null,
    documentUrl: null,
    hasDocument: true,
    documentDeletedAt: null,
    note: null,
    status: 'PENDING',
    reviewedAt: null,
    reviewedBy: null,
    expiresAt: null,
    createdAt: new Date(Date.UTC(2026, 11, 14, 10) + filed * 60_000).toISOString(),
    rejectionReason: null,
    referenceNumber: null,
    taxIdNumber: null,
    applicant: {
      userId,
      role: profile.kind === 'TALENT' ? 'TALENT' : 'PRODUCER',
      fullName: null,
      phone: null,
    },
    profile,
    reviewer: null,
    ...overrides,
  };
}

const SARA_DIDIT = verification('v-sara-didit', 'u-sara', SARA, {
  kind: 'NATIONAL_ID',
  provider: 'DIDIT',
  providerEnvironment: 'live',
  providerStatus: 'In Review',
  hasDocument: false,
});

// Oldest first, as the API sends it: Nile Films' documents are interleaved
// with other applicants' and must come out together.
const QUEUE: AdminVerificationView[] = [
  verification('v-registry', 'u-nile', NILE, { kind: 'COMMERCIAL_REGISTRY' }),
  verification('v-mona-id', 'u-mona', MONA, { kind: 'NATIONAL_ID' }),
  verification('v-tax', 'u-nile', NILE, { kind: 'TAX_ID', taxIdNumber: '987654321' }),
  SARA_DIDIT,
  verification('v-rep', 'u-nile', NILE, { kind: 'REPRESENTATIVE_ID' }),
  verification('v-delta-tax', 'u-delta', DELTA, { kind: 'TAX_ID', taxIdNumber: '123456789' }),
];

/**
 * 22 applicants: Talent 01–18, Nile Films (whose first document is the 19th
 * oldest row and whose other two are the newest), then Talent 19–21.
 * Row-based paging at 20 rows would cut Nile's case in two.
 */
function longQueue(prefix: string): AdminVerificationView[] {
  const row = (n: number) => verification(`${prefix}-t${n}`, `${prefix}-u${n}`, talent(n));
  return [
    ...Array.from({ length: 18 }, (_, i) => row(i + 1)),
    verification(`${prefix}-nile-1`, `${prefix}-nile`, NILE, { kind: 'COMMERCIAL_REGISTRY' }),
    row(19),
    row(20),
    row(21),
    verification(`${prefix}-nile-2`, `${prefix}-nile`, NILE, { kind: 'TAX_ID' }),
    verification(`${prefix}-nile-3`, `${prefix}-nile`, NILE, { kind: 'REPRESENTATIVE_ID' }),
  ];
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const fetchMock = vi.fn<typeof fetch>();
/** What GET /admin/verifications?status=… answers, per status. */
let queues: Partial<Record<VerificationStatus, AdminVerificationView[]>>;

function writes() {
  return fetchMock.mock.calls
    .filter(([, init]) => (init?.method ?? 'GET') !== 'GET')
    .map(([url, init]) => ({
      url: String(url).replace(API, ''),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    }));
}

const listReads = () =>
  fetchMock.mock.calls.filter(([url]) => String(url).startsWith(`${API}?`)).length;

function renderPage() {
  const client = createQueryClient();
  const ui = () => (
    <QueryClientProvider client={client}>
      <VerificationsPage />
    </QueryClientProvider>
  );
  const { rerender } = render(ui());
  return { rerender: () => rerender(ui()) };
}

function bodyRows(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('tbody tr.ant-table-row'));
}

/** Opens the first row that shows every one of `texts`, by clicking the last one. */
async function openRow(...texts: string[]) {
  await waitFor(() => expect(bodyRows().length).toBeGreaterThan(0));
  const target = bodyRows().find((tr) => texts.every((t) => within(tr).queryByText(t)));
  if (!target) throw new Error(`no row with ${texts.join(' + ')}`);
  await userEvent.click(within(target).getByText(texts[texts.length - 1]));
  return screen.findByRole('dialog');
}

describe('/verifications', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/verifications');
    queues = { PENDING: QUEUE };
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (method === 'GET' && url.startsWith(`${API}?`)) {
        const status = new URL(url).searchParams.get('status') as VerificationStatus;
        return json(queues[status] ?? []);
      }
      if (method === 'GET' && url.includes('/document?side=')) {
        return json({
          url: 'https://files.example/doc.jpg',
          expiresAt: '2026-12-14T11:00:00.000Z',
        });
      }
      if (method === 'POST' && url.endsWith('/approve')) return json({ ...QUEUE[0] });
      return json({ title: 'Not found' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("groups a producer's documents together and shows the case's entity type and state", async () => {
    renderPage();
    await screen.findByText('Nile Films');

    const rows = bodyRows();
    expect(rows).toHaveLength(6);
    // Nile Films' first row carries the merged applicant cell, so its Kind is
    // the 2nd cell there; on the group's other rows the Kind cell comes first.
    expect(rows[0].querySelectorAll('td')[1]?.textContent).toBe('Commercial registry');
    expect(rows[1].querySelector('td')?.textContent).toBe('Tax ID');
    expect(rows[2].querySelector('td')?.textContent).toBe("Representative's ID");
    expect(within(rows[3]).getByText('Mona Adel')).toBeInTheDocument();
    expect(within(rows[4]).getByText('Sara Productions')).toBeInTheDocument();
    expect(within(rows[5]).getByText('Delta Ads')).toBeInTheDocument();

    const nileCell = rows[0].querySelector('td')!;
    expect(nileCell).toHaveAttribute('rowspan', '3');
    expect(within(nileCell).getByText('Nile Films')).toBeInTheDocument();
    expect(within(nileCell).getByText(/3 documents/)).toBeInTheDocument();
    expect(within(nileCell).getByText('Company')).toBeInTheDocument();
    expect(within(nileCell).getByText('Verification pending')).toBeInTheDocument();
    expect(screen.getAllByText('Nile Films')).toHaveLength(1);

    const saraCell = rows[4].querySelector('td')!;
    expect(within(saraCell).getByText('Individual')).toBeInTheDocument();
    expect(within(saraCell).getByText('Verification pending')).toBeInTheDocument();
    expect(within(rows[5]).getByText('Verification rejected')).toBeInTheDocument();
    // Talents have no business verification.
    expect(within(rows[3]).queryByTestId('producer-case-tags')).not.toBeInTheDocument();
  });

  it('shows the tax registration number and the whole case in the drawer', async () => {
    renderPage();
    const drawer = await openRow('Delta Ads', 'Tax ID');

    expect(within(drawer).getByText('Tax registration no.')).toBeInTheDocument();
    expect(within(drawer).getByText('123-456-789')).toBeInTheDocument();
    const producerCase = within(drawer).getByTestId('producer-case');
    expect(within(producerCase).getByText('Company')).toBeInTheDocument();
    expect(within(producerCase).getByText('Rejected')).toBeInTheDocument();
    expect(within(producerCase).getByText("Still needs: Representative's ID")).toBeInTheDocument();
    // The registry and tax card are optional: never listed as missing.
    expect(
      within(producerCase).queryByText(/Still needs:.*(Commercial registry|Tax ID)/),
    ).toBeNull();
  });

  it("reads the representative's ID back side through ?side=back", async () => {
    renderPage();
    const drawer = await openRow("Representative's ID");

    expect(within(drawer).getByText('front')).toBeInTheDocument();
    expect(within(drawer).getByText('back')).toBeInTheDocument();
    const viewButtons = within(drawer).getAllByRole('button', { name: /view document/i });
    expect(viewButtons).toHaveLength(2);

    await userEvent.click(viewButtons[1]);
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(`${API}/v-rep/document?side=back`, expect.anything()),
    );
  });

  it("keeps Approve disabled on a producer's Didit row until a live pass, Reject stays open", async () => {
    renderPage();
    const drawer = await openRow('Sara Productions');

    expect(within(drawer).getByRole('button', { name: /approve/i })).toBeDisabled();
    expect(within(drawer).getByRole('button', { name: /reject/i })).toBeEnabled();
    expect(
      within(drawer).getByText(/Approve unlocks once Didit has passed this identity check/),
    ).toBeInTheDocument();
  });

  it('the open drawer follows the live row: Refresh picks up a Didit pass', async () => {
    renderPage();
    const drawer = await openRow('Sara Productions');
    expect(within(drawer).getByRole('button', { name: /approve/i })).toBeDisabled();

    queues.PENDING = QUEUE.map((v) =>
      v.id === SARA_DIDIT.id ? { ...v, providerStatus: 'Approved' } : v,
    );
    const reads = listReads();
    await userEvent.click(screen.getByRole('button', { name: /refresh/i }));

    await waitFor(() => expect(listReads()).toBe(reads + 1));
    await waitFor(() =>
      expect(within(drawer).getByRole('button', { name: /approve/i })).toBeEnabled(),
    );
  });

  it('reopening a row refetches it', async () => {
    renderPage();
    let drawer = await openRow('Sara Productions');
    expect(within(drawer).getByRole('button', { name: /approve/i })).toBeDisabled();
    await userEvent.click(within(drawer).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    queues.PENDING = QUEUE.map((v) =>
      v.id === SARA_DIDIT.id ? { ...v, providerStatus: 'Approved' } : v,
    );
    drawer = await openRow('Sara Productions');

    await waitFor(() =>
      expect(within(drawer).getByRole('button', { name: /approve/i })).toBeEnabled(),
    );
  });

  it("credits the admin, not Didit, with a producer's decided Didit row", async () => {
    window.history.replaceState(null, '', '/verifications?status=APPROVED');
    queues = {
      APPROVED: [
        {
          ...SARA_DIDIT,
          status: 'APPROVED',
          providerStatus: 'Approved',
          reviewedAt: '2026-12-15T09:00:00.000Z',
          reviewedBy: 'adm-1',
          reviewer: { userId: 'adm-1', email: 'ops@on-set.app', fullName: 'Ops Admin' },
        },
        verification('v-mona-didit', 'u-mona', MONA, {
          provider: 'DIDIT',
          providerEnvironment: 'live',
          providerStatus: 'Approved',
          status: 'APPROVED',
          reviewedAt: '2026-12-15T09:00:00.000Z',
        }),
      ],
    };
    renderPage();

    let drawer = await openRow('Sara Productions');
    expect(within(drawer).getByText(/by ops@on-set\.app$/)).toBeInTheDocument();
    expect(within(drawer).queryByText(/by Didit$/)).not.toBeInTheDocument();
    await userEvent.click(within(drawer).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    drawer = await openRow('Mona Adel');
    expect(within(drawer).getByText(/by Didit$/)).toBeInTheDocument();
  });

  it("says when the ID under review is a guardian's, for a child's profile (UX phase B7)", async () => {
    queues = { PENDING: [...QUEUE, verification('v-layla-id', 'u-hoda', LAYLA)] };
    renderPage();
    await screen.findByText('Layla Hassan');

    const layla = bodyRows().find((tr) => within(tr).queryByText('Layla Hassan'))!;
    expect(within(layla).getByTestId('guardian-managed-tag')).toHaveTextContent('Guardian-managed');
    const mona = bodyRows().find((tr) => within(tr).queryByText('Mona Adel'))!;
    expect(within(mona).queryByTestId('guardian-managed-tag')).toBeNull();

    const drawer = await openRow('Layla Hassan');
    const notice = within(drawer).getByTestId('guardian-managed');
    expect(notice).toHaveTextContent('Guardian-managed minor · Guardian: Hoda Hassan');
    expect(notice).toHaveTextContent("The ID under review is the guardian's");
    expect(within(drawer).getByText('Born 4 Mar 2016')).toBeInTheDocument();
  });

  it('shows no guardian notice on an adult talent', async () => {
    renderPage();
    const drawer = await openRow('Mona Adel');
    expect(within(drawer).queryByTestId('guardian-managed')).toBeNull();
  });

  it('approves a personal ID without a reference number', async () => {
    renderPage();
    const drawer = await openRow('Mona Adel');
    await userEvent.click(within(drawer).getByRole('button', { name: /approve/i }));

    expect(
      await screen.findByText(/is a personal ID: its number is never recorded/),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/reference number/i)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));

    await waitFor(() => expect(writes()).toEqual([{ url: '/v-mona-id/approve', body: {} }]));
  });

  it('sends a licence reference number on a commercial registry', async () => {
    renderPage();
    const drawer = await openRow('Commercial registry');
    await userEvent.click(within(drawer).getByRole('button', { name: /approve/i }));

    await userEvent.type(await screen.findByLabelText(/reference number/i), ' CR-4471 ');
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));

    await waitFor(() =>
      expect(writes()).toEqual([
        { url: '/v-registry/approve', body: { referenceNumber: 'CR-4471' } },
      ]),
    );
  });

  it('approves and rejects an optional tax card like any other document (owner, 2026-12-17)', async () => {
    const base = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (input, init) =>
      (init?.method ?? 'GET') === 'POST' && String(input).endsWith('/reject')
        ? json({ ...QUEUE[0], status: 'REJECTED' })
        : base(input, init),
    );
    renderPage();

    // Nile Films' rows share one applicant cell, so its tax card row is the first "Tax ID".
    let drawer = await openRow('Tax ID');
    expect(within(drawer).getByText('987-654-321')).toBeInTheDocument();
    await userEvent.click(within(drawer).getByRole('button', { name: /approve/i }));
    await userEvent.type(await screen.findByLabelText(/reference number/i), 'TX-12');
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(writes()).toEqual([{ url: '/v-tax/approve', body: { referenceNumber: 'TX-12' } }]),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    drawer = await openRow('Delta Ads', 'Tax ID');
    await userEvent.click(within(drawer).getByRole('button', { name: /reject/i }));
    await userEvent.type(await screen.findByLabelText('Reason'), ' Tax card is unreadable ');
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    await waitFor(() =>
      expect(writes()).toEqual([
        { url: '/v-tax/approve', body: { referenceNumber: 'TX-12' } },
        { url: '/v-delta-tax/reject', body: { reason: 'Tax card is unreadable' } },
      ]),
    );
  });

  describe('paging', () => {
    const kinds = () => bodyRows().map((tr) => tr.textContent ?? '');

    it("pages by applicant and never splits a producer's case", async () => {
      queues = { PENDING: longQueue('p') };
      renderPage();
      await screen.findByText('Nile Films');

      expect(screen.getByText('22 applicants')).toBeInTheDocument();
      // Page 1 holds 20 applicants: Talent 01–19 and all three of Nile Films' documents.
      expect(bodyRows()).toHaveLength(22);
      const nileRow = bodyRows().find((tr) => within(tr).queryByText('Nile Films'))!;
      expect(nileRow.querySelector('td')).toHaveAttribute('rowspan', '3');
      expect(kinds().filter((k) => /Tax ID|Representative's ID/.test(k))).toHaveLength(2);

      await userEvent.click(screen.getByTitle('2'));

      await waitFor(() => expect(bodyRows()).toHaveLength(2));
      expect(screen.queryByText('Nile Films')).not.toBeInTheDocument();
      expect(screen.getByText('Talent 20')).toBeInTheDocument();
      expect(screen.getByText('Talent 21')).toBeInTheDocument();
    });

    it('starts again at page 1 when the status in the URL changes (back/forward)', async () => {
      queues = {
        PENDING: longQueue('p'),
        REJECTED: longQueue('r').map((v) => ({ ...v, status: 'REJECTED' as const })),
      };
      const { rerender } = renderPage();
      await screen.findByText('Nile Films');
      await userEvent.click(screen.getByTitle('2'));
      await waitFor(() => expect(bodyRows()).toHaveLength(2));

      window.history.pushState(null, '', '/verifications?status=REJECTED');
      rerender();

      await waitFor(() => expect(bodyRows()).toHaveLength(22));
      expect(screen.getByText('Nile Films')).toBeInTheDocument();
      expect(document.querySelector('.ant-pagination-item-active')).toHaveTextContent('1');
    });
  });
});
