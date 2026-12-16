import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App as AntdApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PRODUCER_ACCOUNT_TYPE_QUERY_KEYS } from '@/api/producerAccountTypes';
import { createQueryClient } from '@/lib/queryClient';
import type { ProducerAccountGroup } from '@/shared';
import {
  PRODUCER_ACCOUNT_TYPE_TAXONOMY_SEED as SEED,
  type ProducerAccountTypeItemView,
  type ProducerAccountTypeTaxonomyView,
} from '@/shared/taxonomy/producer-account-types';

import { AccountTypeFormModal } from './AccountTypeFormModal';

vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

const API = 'http://localhost:3000/v1/admin/producer-account-types';

const type = (id: string, key: string, en: string, archived = false) => ({
  id,
  key,
  label: { ar: `ع ${en}`, en },
  archived,
});
const POST = type('pat_post', 'POST_PRODUCTION', 'Post-production');
const POST_2_OLD = type('pat_post_2', 'POST_PRODUCTION_2', 'Post / production', true);
const CASTING = type('pat_casting', 'CASTING_AGENCY', 'Casting agency', true);
const SCOUTS = type('pat_scouts', 'LOCATION_SCOUTS', 'Location scouts', true);

/** The seed with `extra` types added to their groups. */
function viewWith(
  revision: number,
  extra: Partial<Record<ProducerAccountGroup, ProducerAccountTypeItemView[]>>,
): ProducerAccountTypeTaxonomyView {
  return {
    revision,
    groups: SEED.groups.map((g) => ({ ...g, types: [...g.types, ...(extra[g.group] ?? [])] })),
  };
}

/** Our cached copy: Casting agency archived; no Location scouts yet. */
const CACHED = viewWith(7, { PRODUCTION_COMPANY: [POST, POST_2_OLD], AGENCY: [CASTING] });

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}
const duplicateOf = (existingTypeId: string) =>
  json(
    {
      code: 'PRODUCER_ACCOUNT_TYPE_DUPLICATE',
      status: 409,
      title: 'Conflict',
      params: { existingTypeId },
    },
    409,
  );

const fetchMock = vi.fn<typeof fetch>();
/** What the server's list holds now (what a reload answers). */
let serverList: () => Response;
let answerCreate: () => Response;

function renderModal(group: ProducerAccountGroup = 'AGENCY') {
  const client = createQueryClient();
  client.setQueryData(PRODUCER_ACCOUNT_TYPE_QUERY_KEYS.list, CACHED);
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <AntdApp>
        <AccountTypeFormModal view={CACHED} group={group} onClose={onClose} />
      </AntdApp>
    </QueryClientProvider>,
  );
  return { client, onClose };
}

async function fillLabels(ar: string, en: string) {
  const user = userEvent.setup();
  const dialog = await screen.findByRole('dialog');
  await user.type(within(dialog).getByLabelText('Arabic label'), ar);
  await user.type(within(dialog).getByLabelText('English label'), en);
  return { user, dialog };
}

const listReads = () =>
  fetchMock.mock.calls.filter(
    ([url, init]) => String(url) === API && (init?.method ?? 'GET') === 'GET',
  ).length;

vi.setConfig({ testTimeout: 20_000 });

describe('<AccountTypeFormModal>', () => {
  beforeEach(() => {
    serverList = () => json(CACHED);
    answerCreate = () => json({ ...CACHED, revision: 8 });
    fetchMock.mockReset().mockImplementation(async (input, init) => {
      const url = String(input);
      if ((init?.method ?? 'GET') === 'GET' && url === API) return serverList();
      if (init?.method === 'POST' && url === `${API}/types`) return answerCreate();
      return json({ title: 'Not found' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  describe('key preview', () => {
    it('numbers the key past a live type with another label, skipping archived keys', async () => {
      renderModal('PRODUCTION_COMPANY');
      const { dialog } = await fillLabels('ما بعد الإنتاج', 'Post production');

      // POST_PRODUCTION is live ("Post-production"); POST_PRODUCTION_2 is archived.
      expect(within(dialog).getByTestId('account-type-key')).toHaveTextContent('POST_PRODUCTION_3');
    });

    it('warns that saving will offer a restore when an archived type holds the key', async () => {
      renderModal();
      const { dialog } = await fillLabels('وكالة', 'Casting Agency');

      expect(within(dialog).queryByTestId('account-type-key')).not.toBeInTheDocument();
      expect(within(dialog).getByTestId('account-type-key-note')).toHaveTextContent(
        'The archived type “Casting agency” in Agency holds the key CASTING_AGENCY. ' +
          'Saving will offer to restore it instead.',
      );
    });

    it('says when a live type already uses the name', async () => {
      renderModal();
      const { dialog } = await fillLabels('وكالة', 'advertising  agency');

      expect(within(dialog).getByTestId('account-type-key-note')).toHaveTextContent(
        '“Advertising Agency” in Agency already uses this name.',
      );
    });
  });

  describe('a 409 duplicate', () => {
    it('reloads the list and offers to restore a type our copy did not have yet', async () => {
      serverList = () => json(viewWith(9, { PRODUCTION_COMPANY: [SCOUTS] }));
      answerCreate = () => duplicateOf('pat_scouts');
      renderModal('PRODUCTION_COMPANY');
      const before = listReads();
      const { user, dialog } = await fillLabels('كشافة', 'Location scouts');
      await user.click(within(dialog).getByRole('button', { name: 'Add type' }));

      expect(
        await within(dialog).findByText(
          '“Location scouts” already exists in Production company but is archived. ' +
            'Restore it instead.',
        ),
      ).toBeInTheDocument();
      expect(
        within(dialog).getByRole('button', { name: 'Restore Location scouts' }),
      ).toBeInTheDocument();
      expect(listReads()).toBe(before + 1);
    });

    it('does not offer a restore when the server has the type live again', async () => {
      // Archived in our copy, restored by someone else since.
      serverList = () => json(viewWith(9, { AGENCY: [{ ...CASTING, archived: false }] }));
      answerCreate = () => duplicateOf('pat_casting');
      renderModal();
      const { user, dialog } = await fillLabels('وكالة', 'Casting agency');
      await user.click(within(dialog).getByRole('button', { name: 'Add type' }));

      expect(
        await within(dialog).findByText('“Casting agency” already exists in Agency.'),
      ).toBeInTheDocument();
      expect(within(dialog).queryByRole('button', { name: /^Restore/ })).not.toBeInTheDocument();
    });

    it('falls back to the plain message when the fresh list does not have the type', async () => {
      answerCreate = () => duplicateOf('pat_gone');
      renderModal();
      const { user, dialog } = await fillLabels('وكالة', 'Something new');
      await user.click(within(dialog).getByRole('button', { name: 'Add type' }));

      expect(
        await within(dialog).findByText('An account type with this name already exists.'),
      ).toBeInTheDocument();
      expect(within(dialog).queryByRole('button', { name: /^Restore/ })).not.toBeInTheDocument();
    });

    it('does not trust the old copy when the reload fails', async () => {
      serverList = () => json({ title: 'Down' }, 503);
      answerCreate = () => duplicateOf('pat_casting');
      renderModal();
      const { user, dialog } = await fillLabels('وكالة', 'Casting agency');
      await user.click(within(dialog).getByRole('button', { name: 'Add type' }));

      expect(
        await within(dialog).findByText('An account type with this name already exists.'),
      ).toBeInTheDocument();
      await waitFor(() =>
        expect(within(dialog).queryByRole('button', { name: /^Restore/ })).toBeNull(),
      );
    });
  });
});
