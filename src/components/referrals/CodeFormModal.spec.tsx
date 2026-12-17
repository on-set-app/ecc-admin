import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import dayjs from 'dayjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setSession } from '@/stores/session';

import { CodeFormModal, toCreateInput, toUpdateInput } from './CodeFormModal';
import {
  ADMIN_SESSION,
  errorJson,
  FORM_SUBMIT_WAIT,
  json,
  makeCode,
  renderWithClient,
  stubAdminApi,
  writesOf,
} from './testFixtures';

const toastError = vi.fn();
vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: (m: string) => toastError(m) },
}));

vi.setConfig({ testTimeout: 20_000 });

describe('toCreateInput / toUpdateInput', () => {
  it('leaves blanks out of a create so the server generates the code', () => {
    expect(toCreateInput({ code: '  ', label: ' AUC ', partnerName: '', maxUses: 50 })).toEqual({
      label: 'AUC',
      maxUses: 50,
    });
    const input = toCreateInput({
      code: ' auc-theatre ',
      label: 'AUC',
      partnerName: ' AUC Theatre ',
      maxUses: 50,
      expiresAt: dayjs(new Date(2027, 2, 1, 10)),
    });
    expect(input).toMatchObject({ code: 'AUC-THEATRE', partnerName: 'AUC Theatre' });
    expect(new Date(input.expiresAt!).getHours()).toBe(23);
  });

  it('patches only what changed and sends null to clear', () => {
    const code = makeCode({ expiresAt: new Date(2027, 2, 1, 23, 59).toISOString() });
    const same = {
      label: code.label!,
      partnerName: code.partnerName!,
      maxUses: code.maxUses,
      expiresAt: dayjs(code.expiresAt),
    };
    expect(toUpdateInput(code, same)).toEqual({});
    expect(toUpdateInput(code, { ...same, partnerName: '', expiresAt: null })).toEqual({
      partnerName: null,
      expiresAt: null,
    });
    expect(toUpdateInput(code, { ...same, maxUses: 150, label: 'New' })).toEqual({
      maxUses: 150,
      label: 'New',
    });
  });

  it('sends only maxUses for a personal code', () => {
    const personal = makeCode({ kind: 'PERSONAL', label: null, partnerName: null, maxUses: 5 });
    expect(toUpdateInput(personal, { label: 'x', partnerName: 'y', maxUses: 8 })).toEqual({
      maxUses: 8,
    });
  });
});

describe('<CodeFormModal>', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    window.localStorage.clear();
    setSession(ADMIN_SESSION);
    fetchMock.mockReset();
    toastError.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('previews the stored code and link while typing', async () => {
    const user = userEvent.setup();
    renderWithClient(<CodeFormModal onClose={vi.fn()} />);
    await user.type(await screen.findByLabelText('Code (optional)'), 'onset-auc-theatre');
    expect(screen.getByTestId('code-preview')).toHaveTextContent(
      'Stored as AUCTHEATRE · link https://on-set.app/i/AUCTHEATRE',
    );
  });

  it('shows REFERRAL_CODE_TAKEN under the code field, not in a toast', async () => {
    stubAdminApi(fetchMock, (url, init) =>
      url === '/referrals/codes' && init?.method === 'POST'
        ? errorJson(409, 'REFERRAL_CODE_TAKEN', 'Referral code taken')
        : undefined,
    );
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithClient(<CodeFormModal onClose={onClose} />);

    await user.type(await screen.findByLabelText('Code (optional)'), 'AUC-THEATRE');
    await user.type(screen.getByLabelText('Label'), 'AUC theatre club');
    await user.click(screen.getByRole('button', { name: 'Create code' }));

    expect(await screen.findByText(/already taken/, {}, FORM_SUBMIT_WAIT)).toBeInTheDocument();
    expect(toastError).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(writesOf(fetchMock)[0]).toEqual({
      method: 'POST',
      url: '/referrals/codes',
      body: { code: 'AUC-THEATRE', label: 'AUC theatre club', maxUses: 100 },
    });
  });

  it('refuses a malformed code before sending', async () => {
    const user = userEvent.setup();
    renderWithClient(<CodeFormModal onClose={vi.fn()} />);
    await user.type(await screen.findByLabelText('Code (optional)'), 'AUC THEATRE');
    await user.type(screen.getByLabelText('Label'), 'AUC');
    await user.click(screen.getByRole('button', { name: 'Create code' }));
    expect(await screen.findByText(/Only letters/, {}, FORM_SUBMIT_WAIT)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('creates and hands back the new code', async () => {
    const created = makeCode({ id: 'rc_new', code: 'X7Y8Z9Q2', displayCode: 'ONSET-X7Y8Z9Q2' });
    stubAdminApi(fetchMock, (url, init) =>
      url === '/referrals/codes' && init?.method === 'POST' ? json(created, 201) : undefined,
    );
    const onSaved = vi.fn();
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithClient(<CodeFormModal onClose={onClose} onSaved={onSaved} />);

    await user.type(await screen.findByLabelText('Label'), 'Spring workshop');
    await user.click(screen.getByRole('button', { name: 'Create code' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(created));
    expect(onClose).toHaveBeenCalled();
    expect(writesOf(fetchMock)[0].body).toEqual({ label: 'Spring workshop', maxUses: 100 });
  });

  it('edits a personal code: seats only, never below what is used', async () => {
    const personal = makeCode({
      kind: 'PERSONAL',
      label: null,
      partnerName: null,
      ownerName: 'Mona',
      maxUses: 5,
      usesCount: 4,
    });
    stubAdminApi(fetchMock, (url, init) =>
      url === `/referrals/codes/${personal.id}` && init?.method === 'PATCH'
        ? json({ ...personal, maxUses: 9 })
        : undefined,
    );
    const user = userEvent.setup();
    renderWithClient(<CodeFormModal code={personal} onClose={vi.fn()} />);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText('Label')).not.toBeInTheDocument();
    const seats = within(dialog).getByLabelText('Seats');
    await user.clear(seats);
    await user.type(seats, '3');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByText(/At least 4/, {}, FORM_SUBMIT_WAIT)).toBeInTheDocument();

    await user.clear(seats);
    await user.type(seats, '9');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(
      () =>
        expect(writesOf(fetchMock)).toEqual([
          { method: 'PATCH', url: `/referrals/codes/${personal.id}`, body: { maxUses: 9 } },
        ]),
      FORM_SUBMIT_WAIT,
    );
  });
});
