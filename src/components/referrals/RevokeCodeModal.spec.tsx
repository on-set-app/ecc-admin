import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setSession } from '@/stores/session';

import {
  confirmsCode,
  REVOKE_EFFECT_COPY,
  RevokeCodeModal,
  revokeDoneMessage,
  revokePartialMessage,
} from './RevokeCodeModal';
import {
  ADMIN_SESSION,
  FORM_SUBMIT_WAIT,
  json,
  makeCode,
  renderWithClient,
  stubAdminApi,
  writesOf,
} from './testFixtures';

vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

vi.setConfig({ testTimeout: 20_000 });

const CODE = makeCode({ id: 'rc_5', usesCount: 12 });

describe('confirmsCode', () => {
  it('accepts the code however it is typed, and nothing else', () => {
    expect(confirmsCode('AUCTHEATRE', CODE)).toBe(true);
    expect(confirmsCode('onset-auc-theatre', CODE)).toBe(true);
    expect(confirmsCode('AUC', CODE)).toBe(false);
    expect(confirmsCode('', CODE)).toBe(false);
    expect(confirmsCode(undefined, CODE)).toBe(false);
  });
});

describe('<RevokeCodeModal>', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    window.localStorage.clear();
    setSession(ADMIN_SESSION);
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    stubAdminApi(fetchMock, (url, init) =>
      url === '/referrals/codes/rc_5/revoke' && init?.method === 'POST'
        ? json({ code: { ...CODE, status: 'REVOKED' }, suspended: 12, remaining: 0 })
        : // The success path refreshes lists; answer them empty.
          json({ items: [], nextCursor: null }),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('stays locked until the code is typed back, and needs a reason', async () => {
    const user = userEvent.setup();
    renderWithClient(<RevokeCodeModal code={CODE} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByText(REVOKE_EFFECT_COPY)).toBeInTheDocument();
    const ok = within(dialog).getByRole('button', { name: 'Revoke code' });
    expect(ok).toBeDisabled();

    await user.type(within(dialog).getByLabelText(/Type .* to confirm/), 'auc-theatre');
    expect(ok).toBeEnabled();
    await user.click(ok);
    expect(
      await within(dialog).findByText('A reason is required', {}, FORM_SUBMIT_WAIT),
    ).toBeInTheDocument();
    expect(writesOf(fetchMock)).toEqual([]);
  });

  it('revokes and suspends everyone who joined when asked', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithClient(<RevokeCodeModal code={CODE} onClose={onClose} />);
    const dialog = await screen.findByRole('dialog');

    await user.type(within(dialog).getByLabelText(/Reason/), '  Posted on a public forum  ');
    await user.click(within(dialog).getByRole('checkbox', { name: /suspend everyone.*12 people/ }));
    expect(within(dialog).getByText(/every write is refused/)).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/Type .* to confirm/), 'AUCTHEATRE');
    await user.click(within(dialog).getByRole('button', { name: 'Revoke and suspend' }));

    await waitFor(() =>
      expect(writesOf(fetchMock)).toEqual([
        {
          method: 'POST',
          url: '/referrals/codes/rc_5/revoke',
          body: { suspendUsers: true, reason: 'Posted on a public forum' },
        },
      ]),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});

describe('revoke messages', () => {
  const code = { displayCode: 'ONSET-AUCTHEATRE' };

  it('counts the suspended people', () => {
    expect(revokeDoneMessage(code, true, { suspended: 1 })).toBe(
      'ONSET-AUCTHEATRE revoked; 1 person suspended',
    );
    expect(revokeDoneMessage(code, false, { suspended: 0 })).toBe('ONSET-AUCTHEATRE revoked');
  });

  it('says how many are left when the cap is hit', () => {
    expect(revokePartialMessage(code, { suspended: 20000, remaining: 3 })).toMatch(
      /20000 people suspended and 3 people not suspended yet/,
    );
  });
});
