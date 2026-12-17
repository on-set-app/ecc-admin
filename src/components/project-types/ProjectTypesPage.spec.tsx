import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App as AntdApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createQueryClient } from '@/lib/queryClient';
import { PROJECT_TYPE_TAXONOMY_SEED as SEED } from '@/shared/taxonomy/project-type-seed';
import type {
  ProjectTypeGroupView,
  ProjectTypeTaxonomyView,
  ProjectTypeUsageResponse,
} from '@/shared/taxonomy/project-types';

import { ProjectTypesPage } from './ProjectTypesPage';

const { toastSuccess, toastError } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));
vi.mock('react-hot-toast', () => ({ default: { success: toastSuccess, error: toastError } }));

const API = 'http://localhost:3000/v1/admin/project-types';

const GENERAL = SEED.groups[0]!;
const DOCUMENTARY = {
  id: 'pt_documentary',
  key: 'DOCUMENTARY',
  label: { ar: 'وثائقي', en: 'Documentary' },
  archived: true,
  legacyType: 'FILM' as const,
};
const PODCAST = {
  id: 'pt_podcast',
  key: 'PODCAST',
  label: { ar: 'بودكاست', en: 'Podcast' },
  archived: false,
  legacyType: 'WEB' as const,
};
const ONLINE: ProjectTypeGroupView = {
  id: 'ptg_online',
  slug: 'online',
  name: { ar: 'أونلاين', en: 'Online' },
  archived: false,
  types: [PODCAST],
};
const OLD: ProjectTypeGroupView = {
  id: 'ptg_old',
  slug: 'old',
  name: { ar: 'قديم', en: 'Old formats' },
  archived: true,
  types: [],
};

/** The seed's General group (with an archived Documentary), then Online and an archived group. */
const VIEW: ProjectTypeTaxonomyView = {
  revision: 7,
  groups: [{ ...GENERAL, types: [...GENERAL.types, DOCUMENTARY] }, ONLINE, OLD],
};
const USAGE: ProjectTypeUsageResponse = {
  byTypeId: {
    pt_film: { projects: 12, savedSearches: 1, credits: 3 },
    pt_podcast: { projects: 0, savedSearches: 0, credits: 0 },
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
let answerWrite: (url: string) => Response;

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
        <ProjectTypesPage />
      </AntdApp>
    </QueryClientProvider>,
  );
}

const rowOf = async (label: string) => (await screen.findByText(label)).closest('tr')!;

// Full antd tables and modals under jsdom are slow.
vi.setConfig({ testTimeout: 20_000 });

describe('<ProjectTypesPage>', () => {
  beforeEach(() => {
    toastSuccess.mockReset();
    toastError.mockReset();
    answerWrite = () => json({ ...VIEW, revision: 8 });
    fetchMock.mockReset().mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (method === 'GET' && url === `${API}/usage`) return json(USAGE);
      if (method === 'GET' && url === API) return json(VIEW);
      return answerWrite(url.replace(API, ''));
    });
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('lists the groups in order, with keys, legacy values, usage and the revision', async () => {
    renderPage();

    await screen.findByText('Podcast');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Project types',
      'Online',
      'Old formats',
    ]);
    expect(screen.getByText(/revision 7/i)).toBeInTheDocument();

    const film = within(await rowOf('Feature film'));
    expect(film.getByText('FILM', { selector: 'td:nth-child(2) code' })).toBeInTheDocument();
    expect(film.getByLabelText('Feature film’s legacy value is locked')).toBeInTheDocument();
    expect(await film.findByText('12 projects · 1 saved search · 3 credits')).toBeInTheDocument();

    const podcast = within(await rowOf('Podcast'));
    expect(podcast.getByText('Web series')).toBeInTheDocument();
    expect(podcast.queryByLabelText(/legacy value is locked/)).not.toBeInTheDocument();
    expect(podcast.getByText('Unused')).toBeInTheDocument();

    const documentary = within(await rowOf('Documentary'));
    expect(documentary.getByText('Archived')).toBeInTheDocument();
    expect(documentary.getByRole('button', { name: 'Restore Documentary' })).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Restore Old formats' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add type to Old formats' })).toBeNull();
  });

  it('adds a type to a group', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Add type to Online' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Arabic label'), 'بث مباشر');
    await user.type(within(dialog).getByLabelText('English label'), 'Live stream');
    expect(within(dialog).getByTestId('project-type-key')).toHaveTextContent('LIVE_STREAM');
    await user.click(within(dialog).getByRole('combobox', { name: 'Legacy value' }));
    await user.click(await screen.findByTitle('Social media (SOCIAL)'));
    await user.click(within(dialog).getByRole('button', { name: 'Add type' }));

    await waitFor(() =>
      expect(writes()).toEqual([
        {
          method: 'POST',
          url: '/groups/ptg_online/types',
          body: { label: { ar: 'بث مباشر', en: 'Live stream' }, legacyType: 'SOCIAL' },
        },
      ]),
    );
    expect(toastSuccess).toHaveBeenCalledWith('Added “Live stream” to Online.');
  });

  it('relabels a type; its key stays', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Edit Podcast' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByTestId('project-type-key')).toHaveTextContent('PODCAST');
    const en = within(dialog).getByLabelText('English label');
    await user.clear(en);
    await user.type(en, ' Podcast  series ');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(writes()).toEqual([
        {
          method: 'PATCH',
          url: '/types/pt_podcast',
          body: { label: { ar: 'بودكاست', en: 'Podcast series' } },
        },
      ]),
    );
  });

  it('archives a type, and restores one', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Archive Podcast' }));
    await user.click(await screen.findByRole('button', { name: 'Restore Documentary' }));

    await waitFor(() =>
      expect(writes()).toEqual([
        { method: 'PATCH', url: '/types/pt_podcast', body: { archived: true } },
        { method: 'PATCH', url: '/types/pt_documentary', body: { archived: false } },
      ]),
    );
  });

  it('warns before archiving a type older apps still create projects as', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Archive Feature film' }));
    const confirm = await screen.findByRole('dialog');
    expect(confirm).toHaveTextContent('Older app versions still create projects as FILM');
    expect(writes()).toEqual([]);
    await user.click(within(confirm).getByRole('button', { name: 'Archive anyway' }));

    await waitFor(() =>
      expect(writes()).toEqual([
        { method: 'PATCH', url: '/types/pt_film', body: { archived: true } },
      ]),
    );
  });

  it('reorders types within a group and groups on the page', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Move TV up' }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(await screen.findByTestId('project-types-live')).toHaveTextContent(
      'TV moved to position 1 of 9',
    );
    await user.click(screen.getByRole('button', { name: 'Move Online up' }));

    const order = GENERAL.types.map((t) => t.id);
    await waitFor(() =>
      expect(writes()).toEqual([
        {
          method: 'PUT',
          url: '/groups/ptg_general/types-order',
          body: { ids: ['pt_tv', 'pt_film', ...order.slice(2), 'pt_documentary'] },
        },
        {
          method: 'PUT',
          url: '/groups-order',
          body: { ids: ['ptg_online', 'ptg_general', 'ptg_old'] },
        },
      ]),
    );
  });

  it('reloads the list and asks for a retry when the order was stale', async () => {
    answerWrite = () => conflict('PROJECT_TYPE_STALE_ORDER');
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Podcast');
    const before = listReads();

    await user.click(screen.getByRole('button', { name: 'Move Online down' }));

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        'Someone else changed this list. It has been reloaded; try the move again.',
      ),
    );
    await waitFor(() => expect(listReads()).toBe(before + 1));
  });

  it('renames the general group; its key stays', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Rename Project types' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByTestId('project-type-group-slug')).toHaveTextContent('general');
    const en = within(dialog).getByLabelText('English name');
    await user.clear(en);
    await user.type(en, 'Film and TV');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(writes()).toEqual([
        {
          method: 'PATCH',
          url: '/groups/ptg_general',
          body: { name: { ar: 'أنواع المشاريع', en: 'Film and TV' } },
        },
      ]),
    );
  });

  it('adds a group, offering to restore the archived group a name clashes with', async () => {
    answerWrite = (url) =>
      url === '/groups'
        ? conflict('PROJECT_TYPE_DUPLICATE', { existingGroupId: 'ptg_old' })
        : json({ ...VIEW, revision: 8 });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Add group' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Arabic name'), 'قديم');
    await user.type(within(dialog).getByLabelText('English name'), 'Old formats');
    await user.click(within(dialog).getByRole('button', { name: 'Create group' }));

    expect(
      await within(dialog).findByText(
        'The group “Old formats” already has this name but is archived. Restore it instead.',
      ),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Restore Old formats' }));

    await waitFor(() =>
      expect(writes()).toEqual([
        { method: 'POST', url: '/groups', body: { name: { ar: 'قديم', en: 'Old formats' } } },
        { method: 'PATCH', url: '/groups/ptg_old', body: { archived: false } },
      ]),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('asks before archiving a group with live types', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Archive Online' }));
    const confirm = await screen.findByRole('dialog');
    expect(confirm).toHaveTextContent('Its 1 live type leave the app’s picker');
    await user.click(within(confirm).getByRole('button', { name: 'Archive group' }));

    await waitFor(() =>
      expect(writes()).toEqual([
        { method: 'PATCH', url: '/groups/ptg_online', body: { archived: true } },
      ]),
    );
  });
});
