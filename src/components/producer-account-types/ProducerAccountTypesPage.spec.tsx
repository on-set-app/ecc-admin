import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App as AntdApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createQueryClient } from '@/lib/queryClient';
import {
  PRODUCER_ACCOUNT_TYPE_TAXONOMY_SEED as SEED,
  type ProducerAccountTypeItemView,
  type ProducerAccountTypeTaxonomyView,
  type ProducerAccountTypeUsageResponse,
} from '@/shared/taxonomy/producer-account-types';

import { ProducerAccountTypesPage } from './ProducerAccountTypesPage';

const { toastSuccess, toastError } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));
vi.mock('react-hot-toast', () => ({ default: { success: toastSuccess, error: toastError } }));

const API = 'http://localhost:3000/v1/admin/producer-account-types';

const type = (id: string, en: string, ar: string, archived = false) => ({
  id,
  key: id.replace(/^pat_/, '').toUpperCase(),
  label: { ar, en },
  archived,
});
const CASTING = type('pat_casting_agency', 'Casting agency', 'وكالة كاستينج', true);
const TALENT_MGMT = type('pat_talent_management', 'Talent management', 'إدارة مواهب');
const POST_HOUSE = type('pat_post_house', 'Post-production house', 'شركة ما بعد الإنتاج');

const extra: Record<string, ProducerAccountTypeItemView[]> = {
  AGENCY: [CASTING, TALENT_MGMT],
  PRODUCTION_COMPANY: [POST_HOUSE],
};

/** The seed plus three types, as the server sends it (groups in display order). */
const VIEW: ProducerAccountTypeTaxonomyView = {
  revision: 7,
  groups: SEED.groups.map((g) => ({ ...g, types: [...g.types, ...(extra[g.group] ?? [])] })),
};
const USAGE: ProducerAccountTypeUsageResponse = {
  byTypeId: {
    pat_media_production_house: { producers: 12 },
    pat_advertising_agency: { producers: 1 },
  },
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}
const conflict = (code: string, params?: Record<string, unknown>) =>
  json({ code, status: 409, title: 'Conflict', params }, 409);

const fetchMock = vi.fn<typeof fetch>();
/** What the next write answers; the fresh list by default. */
let answerWrite: (url: string, body: unknown) => Response;

function writes() {
  return fetchMock.mock.calls
    .filter(([, init]) => (init?.method ?? 'GET') !== 'GET')
    .map(([url, init]) => ({
      method: init?.method,
      url: String(url).replace(API, ''),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    }));
}
const listReads = () =>
  fetchMock.mock.calls.filter(
    ([url, init]) => String(url) === API && (init?.method ?? 'GET') === 'GET',
  ).length;

function renderPage() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <AntdApp>
        <ProducerAccountTypesPage />
      </AntdApp>
    </QueryClientProvider>,
  );
}

const rowOf = async (label: string) => (await screen.findByText(label)).closest('tr')!;

// Full antd tables and modals under jsdom are slow.
vi.setConfig({ testTimeout: 20_000 });

describe('<ProducerAccountTypesPage>', () => {
  beforeEach(() => {
    toastSuccess.mockReset();
    toastError.mockReset();
    answerWrite = () => json({ ...VIEW, revision: 8 });
    fetchMock.mockReset().mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (method === 'GET' && url === `${API}/usage`) return json(USAGE);
      if (method === 'GET' && url === API) return json(VIEW);
      return answerWrite(url.replace(API, ''), init?.body ? JSON.parse(String(init.body)) : null);
    });
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('lists the four groups in display order, with usage, defaults and the revision', async () => {
    renderPage();

    await screen.findByText('Post-production house');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Production company',
      'Brand',
      'Agency',
      'Independent professional',
    ]);
    expect(screen.getByText(/revision 7/i)).toBeInTheDocument();

    const house = within(await rowOf('Media Production House'));
    expect(house.getByText('Default')).toBeInTheDocument();
    expect(house.getByText('MEDIA_PRODUCTION_HOUSE')).toBeInTheDocument();
    expect(await house.findByText('12 producers')).toBeInTheDocument();
    expect(within(await rowOf('Talent management')).getByText('Unused')).toBeInTheDocument();

    const casting = within(await rowOf('Casting agency'));
    expect(casting.getByText('Archived')).toBeInTheDocument();
    expect(casting.getByRole('button', { name: 'Restore Casting agency' })).toBeInTheDocument();
  });

  it('adds a type to a group, showing the permanent key it will get', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Add type to Agency' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Arabic label'), 'وكالة مواهب');
    await user.type(within(dialog).getByLabelText('English label'), 'Casting & talent');
    expect(within(dialog).getByText('CASTING_TALENT')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Add type' }));

    await waitFor(() =>
      expect(writes()).toEqual([
        {
          method: 'POST',
          url: '/types',
          body: { group: 'AGENCY', label: { ar: 'وكالة مواهب', en: 'Casting & talent' } },
        },
      ]),
    );
    expect(toastSuccess).toHaveBeenCalledWith('Added “Casting & talent” to Agency.');
  });

  it('renames a type; its key stays', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Rename Talent management' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('TALENT_MANAGEMENT')).toBeInTheDocument();
    const en = within(dialog).getByLabelText('English label');
    await user.clear(en);
    await user.type(en, 'Talent  management agency ');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(writes()).toEqual([
        {
          method: 'PATCH',
          url: '/types/pat_talent_management',
          body: { label: { ar: 'إدارة مواهب', en: 'Talent management agency' } },
        },
      ]),
    );
  });

  it('archives and restores a type', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Archive Talent management' }));
    await user.click(await screen.findByRole('button', { name: 'Restore Casting agency' }));

    await waitFor(() =>
      expect(writes()).toEqual([
        { method: 'PATCH', url: '/types/pat_talent_management', body: { archived: true } },
        { method: 'PATCH', url: '/types/pat_casting_agency', body: { archived: false } },
      ]),
    );
  });

  it("warns before archiving a group's default type", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Archive Advertising Agency' }));
    const confirm = await screen.findByRole('dialog');
    expect(confirm).toHaveTextContent('Agency’s default type');
    expect(writes()).toEqual([]);
    await user.click(within(confirm).getByRole('button', { name: 'Archive anyway' }));

    await waitFor(() =>
      expect(writes()).toEqual([
        { method: 'PATCH', url: '/types/pat_advertising_agency', body: { archived: true } },
      ]),
    );
  });

  it('reorders within a group, archived types included', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Move Talent management up' }));

    await waitFor(() =>
      expect(writes()).toEqual([
        {
          method: 'PUT',
          url: '/groups/AGENCY/types-order',
          body: {
            ids: ['pat_advertising_agency', 'pat_talent_management', 'pat_casting_agency'],
          },
        },
      ]),
    );
    expect(await screen.findByTestId('account-types-live')).toHaveTextContent(
      'Talent management moved to position 2 of 3',
    );
  });

  it('reloads the list and asks for a retry when the order was stale', async () => {
    answerWrite = () => conflict('PRODUCER_ACCOUNT_TYPE_STALE_ORDER');
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Talent management');
    const before = listReads();

    await user.click(screen.getByRole('button', { name: 'Move Talent management up' }));

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        'Someone else changed this list. It has been reloaded; try the move again.',
      ),
    );
    await waitFor(() => expect(listReads()).toBe(before + 1));
  });

  it('offers to restore the archived type a new name clashes with', async () => {
    answerWrite = (url) =>
      url === '/types'
        ? conflict('PRODUCER_ACCOUNT_TYPE_DUPLICATE', { existingTypeId: 'pat_casting_agency' })
        : json({ ...VIEW, revision: 8 });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Add type to Agency' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Arabic label'), 'وكالة كاستينج');
    await user.type(within(dialog).getByLabelText('English label'), 'Casting agency');
    await user.click(within(dialog).getByRole('button', { name: 'Add type' }));

    expect(
      await within(dialog).findByText(
        '“Casting agency” already exists in Agency but is archived. Restore it instead.',
      ),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Restore Casting agency' }));

    await waitFor(() =>
      expect(writes().at(-1)).toEqual({
        method: 'PATCH',
        url: '/types/pat_casting_agency',
        body: { archived: false },
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(toastSuccess).toHaveBeenCalledWith('Restored “Casting agency”.');
  });

  it('names a clash with a live type without offering a restore', async () => {
    answerWrite = () =>
      conflict('PRODUCER_ACCOUNT_TYPE_DUPLICATE', { existingTypeId: 'pat_brand' });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Rename Talent management' }));
    const dialog = await screen.findByRole('dialog');
    const en = within(dialog).getByLabelText('English label');
    await user.clear(en);
    await user.type(en, 'Brand');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(await within(dialog).findByText('“Brand” already exists in Brand.')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /^Restore/ })).not.toBeInTheDocument();
  });
});
