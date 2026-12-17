import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App as AntdApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createQueryClient } from '@/lib/queryClient';
import { PROJECT_TYPE_TAXONOMY_SEED as SEED } from '@/shared/taxonomy/project-type-seed';
import type {
  ProjectTypeGroupView,
  ProjectTypeItemView,
  ProjectTypeTaxonomyView,
} from '@/shared/taxonomy/project-types';

import { ProjectTypesPage } from './ProjectTypesPage';

// Writes from the group cards: one card's write in flight holds every other
// card's moves, and a duplicate a card action hits is named from a fresh list.

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: toastError } }));

const API = 'http://localhost:3000/v1/admin/project-types';

const item = (id: string, en: string, ar: string, archived = false): ProjectTypeItemView => ({
  id,
  key: id.replace(/^pt_/, '').toUpperCase(),
  label: { ar, en },
  archived,
  legacyType: 'WEB',
});
const group = (id: string, en: string, types: ProjectTypeItemView[]): ProjectTypeGroupView => ({
  id,
  slug: en.toLowerCase(),
  name: { ar: `ع ${en}`, en },
  archived: false,
  types,
});

const GENERAL = SEED.groups[0]!;
const PODCAST = item('pt_podcast', 'Podcast', 'بودكاست', true);
const BEE = group('ptg_b', 'Bee', [PODCAST]);
const CEE = group('ptg_c', 'Cee', []);
const VIEW: ProjectTypeTaxonomyView = { revision: 7, groups: [GENERAL, BEE, CEE] };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const fetchMock = vi.fn<typeof fetch>();
/** What a list read answers. */
let serverList: () => ProjectTypeTaxonomyView;
/** What the next write answers. */
let answerWrite: (url: string) => Promise<Response> | Response;

const writes = () =>
  fetchMock.mock.calls
    .filter(([, init]) => (init?.method ?? 'GET') !== 'GET')
    .map(([url, init]) => ({
      method: init?.method,
      url: String(url).replace(API, ''),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    }));

const listReads = () =>
  fetchMock.mock.calls.filter(
    ([url, init]) => String(url) === API && (init?.method ?? 'GET') === 'GET',
  ).length;

/** A write that answers `view` only once `release` is called. */
function heldWrite(view: ProjectTypeTaxonomyView) {
  let release = () => {};
  const answer = new Promise<Response>((resolve) => {
    release = () => resolve(json(view));
  });
  return { answer, release: () => release() };
}

function renderPage() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <AntdApp>
        <ProjectTypesPage />
      </AntdApp>
    </QueryClientProvider>,
  );
}

const live = () => screen.getByTestId('project-types-live');

vi.setConfig({ testTimeout: 20_000 });

describe('project type card writes', () => {
  beforeEach(() => {
    toastError.mockReset();
    serverList = () => VIEW;
    answerWrite = () => json({ ...VIEW, revision: 8 });
    fetchMock.mockReset().mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (method === 'GET' && url === `${API}/usage`) return json({ byTypeId: {} });
      if (method === 'GET' && url === API) return json(serverList());
      return answerWrite(url.replace(API, ''));
    });
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("holds another card's group move until the first one lands, then builds it on the new order", async () => {
    const first = heldWrite({ revision: 8, groups: [BEE, GENERAL, CEE] });
    answerWrite = () => first.answer;
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Move Bee up' }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    // Built from the order the first move is about to replace, this would undo it.
    await user.click(screen.getByRole('button', { name: 'Move Cee up' }));
    first.release();
    await waitFor(() => expect(live()).toHaveTextContent('Bee moved to position 1 of 3'));
    expect(writes()).toHaveLength(1);

    answerWrite = () => json({ revision: 9, groups: [BEE, CEE, GENERAL] });
    await user.click(screen.getByRole('button', { name: 'Move Cee up' }));

    await waitFor(() =>
      expect(writes()).toEqual([
        { method: 'PUT', url: '/groups-order', body: { ids: ['ptg_b', 'ptg_general', 'ptg_c'] } },
        { method: 'PUT', url: '/groups-order', body: { ids: ['ptg_b', 'ptg_c', 'ptg_general'] } },
      ]),
    );
  });

  it("holds a type move in one card while another card's write is in flight", async () => {
    const first = heldWrite({ revision: 8, groups: [BEE, GENERAL, CEE] });
    answerWrite = () => first.answer;
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Move Bee up' }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    await user.click(screen.getByRole('button', { name: 'Move TV up' }));
    first.release();
    await waitFor(() => expect(live()).toHaveTextContent('Bee moved to position 1 of 3'));

    expect(writes().map((w) => w.url)).toEqual(['/groups-order']);
  });

  it('reloads the list when a restore clashes, and names the clash from it', async () => {
    // Someone else added a live "Docs" with Podcast's Arabic label meanwhile.
    const docs = item('pt_docs', 'Docs', 'بودكاست');
    answerWrite = () =>
      json(
        {
          code: 'PROJECT_TYPE_DUPLICATE',
          status: 409,
          title: 'Conflict',
          params: { existingTypeId: 'pt_docs' },
        },
        409,
      );
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Podcast');
    const before = listReads();
    serverList = () => ({
      revision: 8,
      groups: [GENERAL, { ...BEE, types: [PODCAST, docs] }, CEE],
    });

    await user.click(screen.getByRole('button', { name: 'Restore Podcast' }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('“Docs” already exists in Bee.'));
    expect(listReads()).toBe(before + 1);
    expect(
      within((await screen.findByText('Docs')).closest('tr')!).getByText('DOCS'),
    ).toBeVisible();
  });
});
