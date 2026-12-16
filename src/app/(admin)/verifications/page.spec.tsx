import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createQueryClient } from '@/lib/queryClient';
import type { AdminVerificationProfile, AdminVerificationView } from '@/shared';

import VerificationsPage from './page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('react-hot-toast', () => ({
  default: { promise: (p: Promise<unknown>) => p, success: vi.fn(), error: vi.fn() },
}));
vi.mock('@/lib/sound', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/sound')>()),
  playCue: vi.fn(),
}));

const API = 'http://localhost:3000/v1/admin/verifications';

const NILE: AdminVerificationProfile = {
  kind: 'PRODUCER',
  id: 'pp-nile',
  displayName: 'Nile Films',
  photoUrl: null,
  dob: null,
  entityType: 'COMPANY',
  verificationSummary: {
    state: 'PENDING',
    approvedAt: null,
    expiresAt: null,
    missingKinds: ['REPRESENTATIVE_ID'],
  },
};
const SARA: AdminVerificationProfile = {
  kind: 'PRODUCER',
  id: 'pp-sara',
  displayName: 'Sara Productions',
  photoUrl: null,
  dob: null,
  entityType: 'INDIVIDUAL',
  verificationSummary: {
    state: 'NOT_SUBMITTED',
    approvedAt: null,
    expiresAt: null,
    missingKinds: ['NATIONAL_ID', 'PASSPORT'],
  },
};
const MONA: AdminVerificationProfile = {
  kind: 'TALENT',
  id: 'tp-mona',
  displayName: 'Mona Adel',
  photoUrl: null,
  dob: '1995-05-05',
  entityType: null,
  verificationSummary: null,
};

let minute = 0;
function verification(
  id: string,
  userId: string,
  profile: AdminVerificationProfile,
  overrides: Partial<AdminVerificationView>,
): AdminVerificationView {
  minute += 1;
  return {
    id,
    kind: 'COMMERCIAL_REGISTRY',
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
    createdAt: `2026-12-14T10:${String(minute).padStart(2, '0')}:00.000Z`,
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

// Oldest first, as the API sends it: Nile Films' documents are interleaved
// with other applicants' and must come out together.
const QUEUE: AdminVerificationView[] = [
  verification('v-registry', 'u-nile', NILE, { kind: 'COMMERCIAL_REGISTRY' }),
  verification('v-mona-id', 'u-mona', MONA, { kind: 'NATIONAL_ID' }),
  verification('v-tax', 'u-nile', NILE, { kind: 'TAX_ID', taxIdNumber: '123456789' }),
  verification('v-sara-didit', 'u-sara', SARA, {
    kind: 'NATIONAL_ID',
    provider: 'DIDIT',
    providerEnvironment: 'live',
    providerStatus: 'In Review',
    hasDocument: false,
  }),
  verification('v-rep', 'u-nile', NILE, { kind: 'REPRESENTATIVE_ID' }),
];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const fetchMock = vi.fn<typeof fetch>();

function writes() {
  return fetchMock.mock.calls
    .filter(([, init]) => (init?.method ?? 'GET') !== 'GET')
    .map(([url, init]) => ({
      url: String(url).replace(API, ''),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    }));
}

function renderPage() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <VerificationsPage />
    </QueryClientProvider>,
  );
}

function bodyRows(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('tbody tr.ant-table-row'));
}

async function openRow(text: string) {
  await screen.findByText('Nile Films');
  const target = bodyRows().find((tr) => within(tr).queryByText(text));
  if (!target) throw new Error(`no row with ${text}`);
  // Click the Kind cell, not the merged applicant cell (it belongs to the first row).
  await userEvent.click(within(target).getByText(text));
  return screen.findByRole('dialog');
}

describe('/verifications', () => {
  beforeEach(() => {
    minute = 0;
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (method === 'GET' && url.startsWith(`${API}?`)) return json(QUEUE);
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

    const kinds = bodyRows().map((tr) => tr.querySelectorAll('td')[1]?.textContent);
    // Nile Films' first row carries the merged applicant cell, so its Kind is
    // the 2nd cell there; on the group's other rows the Kind cell comes first.
    expect(bodyRows()).toHaveLength(5);
    expect(kinds[0]).toBe('Commercial registry');
    expect(bodyRows()[1].querySelector('td')?.textContent).toBe('Tax ID');
    expect(bodyRows()[2].querySelector('td')?.textContent).toBe("Representative's ID");
    expect(kinds[3]).toBe('National ID'); // Mona
    expect(kinds[4]).toBe('National ID'); // Sara (Didit)

    const nileCell = bodyRows()[0].querySelector('td')!;
    expect(nileCell).toHaveAttribute('rowspan', '3');
    expect(within(nileCell).getByText('Nile Films')).toBeInTheDocument();
    expect(within(nileCell).getByText(/3 documents/)).toBeInTheDocument();
    expect(within(nileCell).getByText('Company')).toBeInTheDocument();
    expect(within(nileCell).getByText('Verification pending')).toBeInTheDocument();
    expect(screen.getAllByText('Nile Films')).toHaveLength(1);

    const saraCell = bodyRows()[4].querySelector('td')!;
    expect(within(saraCell).getByText('Individual')).toBeInTheDocument();
    expect(within(saraCell).getByText('Verification not submitted')).toBeInTheDocument();
    // Talents have no business verification.
    expect(within(bodyRows()[3]).queryByTestId('producer-case-tags')).not.toBeInTheDocument();
  });

  it('shows the tax registration number and the whole case in the drawer', async () => {
    renderPage();
    const drawer = await openRow('Tax ID');

    expect(within(drawer).getByText('Tax registration no.')).toBeInTheDocument();
    expect(within(drawer).getByText('123-456-789')).toBeInTheDocument();
    const producerCase = within(drawer).getByTestId('producer-case');
    expect(within(producerCase).getByText('Company')).toBeInTheDocument();
    expect(within(producerCase).getByText('Pending')).toBeInTheDocument();
    expect(within(producerCase).getByText(/Still needs: Representative's ID/)).toBeInTheDocument();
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
});
