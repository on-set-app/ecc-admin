import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GATE_ON_EFFECT, PAUSE_EFFECT, type ReferralSettings } from '@/lib/referrals';
import { setSession } from '@/stores/session';

import { ReferralSettingsPage, SETTINGS_SAVED_COPY } from './ReferralSettingsPage';
import {
  ADMIN_SESSION,
  FORM_SUBMIT_WAIT,
  json,
  renderWithClient,
  SETTINGS_OFF,
  stubAdminApi,
  writesOf,
} from './testFixtures';

vi.mock('next/navigation', () => ({
  usePathname: () => '/referrals/settings',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
const toastSuccess = vi.fn();
vi.mock('react-hot-toast', () => ({
  default: { success: (m: string) => toastSuccess(m), error: vi.fn() },
}));

vi.setConfig({ testTimeout: 20_000 });

describe('<ReferralSettingsPage>', () => {
  const fetchMock = vi.fn<typeof fetch>();
  let server: ReferralSettings;

  beforeEach(() => {
    window.localStorage.clear();
    setSession(ADMIN_SESSION);
    fetchMock.mockReset();
    toastSuccess.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    server = { ...SETTINGS_OFF };
    stubAdminApi(fetchMock, (url, init) => {
      if (url !== '/referrals/settings') return undefined;
      if (init?.method === 'PUT') {
        server = { ...server, ...JSON.parse(String(init.body)) };
      }
      return json(server);
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const gate = () => screen.findByRole('switch', { name: /need a referral code/i });
  const pause = () => screen.findByRole('switch', { name: /pause new sign-ups/i });

  it('confirms turning the gate on, explaining old builds, before saving', async () => {
    const user = userEvent.setup();
    renderWithClient(<ReferralSettingsPage />);

    await user.click(await gate());
    await user.click(screen.getByRole('button', { name: 'Save' }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(GATE_ON_EFFECT.title)).toBeInTheDocument();
    expect(within(dialog).getByText(/cannot create talent accounts/)).toBeInTheDocument();
    expect(writesOf(fetchMock)).toEqual([]);

    await user.click(within(dialog).getByRole('button', { name: 'Yes, save' }));
    await waitFor(() =>
      expect(writesOf(fetchMock)).toEqual([
        { method: 'PUT', url: '/referrals/settings', body: { talentReferralRequired: true } },
      ]),
    );
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith(SETTINGS_SAVED_COPY));
  });

  it('sends nothing when the confirmation is cancelled', async () => {
    const user = userEvent.setup();
    renderWithClient(<ReferralSettingsPage />);

    await user.click(await pause());
    await user.click(screen.getByRole('button', { name: 'Save' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(PAUSE_EFFECT.title)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(writesOf(fetchMock)).toEqual([]);
  });

  it('saves a pause with its message in both languages', async () => {
    const user = userEvent.setup();
    renderWithClient(<ReferralSettingsPage />);

    await user.click(await pause());
    await user.type(screen.getByLabelText('English'), 'Invites are paused for a week.');
    await user.type(screen.getByLabelText('Arabic'), 'الدعوات متوقفة أسبوع');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Yes, save' }),
    );

    await waitFor(() =>
      expect(writesOf(fetchMock)[0]?.body).toEqual({
        referralsPaused: true,
        referralsPausedMessage: {
          en: 'Invites are paused for a week.',
          ar: 'الدعوات متوقفة أسبوع',
        },
      }),
    );
  });

  it('refuses a message in one language only', async () => {
    const user = userEvent.setup();
    renderWithClient(<ReferralSettingsPage />);

    await user.type(await screen.findByLabelText('English'), 'Paused');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText(/clear the English text/, {}, FORM_SUBMIT_WAIT),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(writesOf(fetchMock)).toEqual([]);
  });

  it('turns the gate off without a confirmation', async () => {
    server = { ...SETTINGS_OFF, talentReferralRequired: true };
    const user = userEvent.setup();
    renderWithClient(<ReferralSettingsPage />);

    expect(await screen.findByText(/app builds without the referral field/)).toBeInTheDocument();
    await user.click(await gate());
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(writesOf(fetchMock)).toEqual([
        { method: 'PUT', url: '/referrals/settings', body: { talentReferralRequired: false } },
      ]),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
