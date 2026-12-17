import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setSession } from '@/stores/session';

import { grantSummary, SeatGrantsPage, seatsNoun, toSeatGrantInput } from './SeatGrantsPage';
import {
  ADMIN_SESSION,
  FORM_SUBMIT_WAIT,
  json,
  renderWithClient,
  stubAdminApi,
  writesOf,
} from './testFixtures';

vi.mock('next/navigation', () => ({
  usePathname: () => '/referrals/seat-grants',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

vi.setConfig({ testTimeout: 20_000 });

const TALENT = {
  id: 'u_mona',
  role: 'TALENT',
  phone: '+201000000011',
  email: null,
  fullName: 'Mona Adel',
  displayName: 'Mona',
  verified: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  deletedAt: null,
  suspendedAt: null,
  suspensionReason: null,
};

describe('seat grant helpers', () => {
  it('sends exactly one target', () => {
    expect(toSeatGrantInput({ target: 'all', seats: 3 })).toEqual({ allTalents: true, seats: 3 });
    expect(
      toSeatGrantInput({ target: 'one', talent: { value: ' u_1 ', label: 'Mona' }, seats: 2 }),
    ).toEqual({ userId: 'u_1', seats: 2 });
  });

  it('words the confirmation', () => {
    expect(seatsNoun(1)).toBe('1 seat');
    expect(grantSummary({ target: 'all', seats: 2 }).title).toBe('Give 2 seats to every talent?');
    expect(
      grantSummary({ target: 'one', talent: { value: 'u_1', label: 'Mona' }, seats: 1 }).title,
    ).toBe('Give 1 seat to Mona?');
  });
});

describe('<SeatGrantsPage>', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    window.localStorage.clear();
    setSession(ADMIN_SESSION);
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    stubAdminApi(fetchMock, (url, init) => {
      if (url.startsWith('/users?')) {
        return json({ items: [TALENT], total: 1, page: 1, pageSize: 10 });
      }
      if (url === '/referrals/seat-grants' && init?.method === 'POST') return json({ ok: true });
      return undefined;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('gives seats to every talent after a confirmation', async () => {
    const user = userEvent.setup();
    renderWithClient(<SeatGrantsPage />);

    await user.click(await screen.findByRole('radio', { name: 'All talents' }));
    const seats = screen.getByLabelText('Seats');
    await user.clear(seats);
    await user.type(seats, '2');
    await user.click(screen.getByRole('button', { name: 'Give seats…' }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Give 2 seats to every talent?')).toBeInTheDocument();
    expect(writesOf(fetchMock)).toEqual([]);
    await user.click(within(dialog).getByRole('button', { name: 'Give seats' }));

    await waitFor(() =>
      expect(writesOf(fetchMock)).toEqual([
        { method: 'POST', url: '/referrals/seat-grants', body: { allTalents: true, seats: 2 } },
      ]),
    );
  });

  it('needs a talent for a single grant, and searches talents only', async () => {
    const user = userEvent.setup();
    renderWithClient(<SeatGrantsPage />);

    await user.click(await screen.findByRole('button', { name: 'Give seats…' }));
    expect(await screen.findByText('Pick a talent', {}, FORM_SUBMIT_WAIT)).toBeInTheDocument();

    await user.click(screen.getByRole('combobox', { name: 'Talent' }));
    await user.click(await screen.findByText('Mona · +201000000011'));
    await user.click(screen.getByRole('button', { name: 'Give seats…' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Give 1 seat to Mona/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Give seats' }));

    await waitFor(() =>
      expect(writesOf(fetchMock)[0]?.body).toEqual({ userId: 'u_mona', seats: 1 }),
    );
    const searches = fetchMock.mock.calls
      .map(([u]) => String(u))
      .filter((u) => u.includes('/users?'));
    expect(searches.every((u) => u.includes('role=TALENT'))).toBe(true);
  });

  it('takes a pasted user id as is', async () => {
    const user = userEvent.setup();
    renderWithClient(<SeatGrantsPage />);

    const picker = await screen.findByRole('combobox', { name: 'Talent' });
    await user.click(picker);
    await user.type(picker, 'cmabc123xyz');
    await user.click(await screen.findByText('Use pasted id: cmabc123xyz'));
    await user.click(screen.getByRole('button', { name: 'Give seats…' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Give seats' }),
    );

    await waitFor(() =>
      expect(writesOf(fetchMock)[0]?.body).toEqual({ userId: 'cmabc123xyz', seats: 1 }),
    );
  });
});
