import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App as AntdApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PROJECT_TYPE_QUERY_KEYS } from '@/api/projectTypes';
import { createQueryClient } from '@/lib/queryClient';
import { PROJECT_TYPE_TAXONOMY_SEED as SEED } from '@/shared/taxonomy/project-type-seed';
import type {
  ProjectTypeGroupView,
  ProjectTypeItemView,
  ProjectTypeTaxonomyView,
} from '@/shared/taxonomy/project-types';

import { ProjectTypeFormModal } from './ProjectTypeFormModal';

const { toastSuccess } = vi.hoisted(() => ({ toastSuccess: vi.fn() }));
vi.mock('react-hot-toast', () => ({ default: { success: toastSuccess, error: vi.fn() } }));

const API = 'http://localhost:3000/v1/admin/project-types';

const item = (id: string, key: string, en: string, archived = false): ProjectTypeItemView => ({
  id,
  key,
  label: { ar: `ع ${en}`, en },
  archived,
  legacyType: 'FILM',
});
const DOCUMENTARY = item('pt_documentary', 'DOCUMENTARY', 'Documentary', true);
const STAGE = item('pt_stage', 'STAGE_PLAY', 'Stage play', true);
const ANIMATION = item('pt_animation', 'ANIMATION', 'Animation');

const GENERAL = SEED.groups[0]!;
const ONLINE: ProjectTypeGroupView = {
  id: 'ptg_online',
  slug: 'online',
  name: { ar: 'أونلاين', en: 'Online' },
  archived: false,
  types: [],
};

function viewWith(revision: number, extra: ProjectTypeItemView[]): ProjectTypeTaxonomyView {
  return { revision, groups: [{ ...GENERAL, types: [...GENERAL.types, ...extra] }, ONLINE] };
}

/** Our cached copy: Documentary archived, Animation live; no Stage play yet. */
const CACHED = viewWith(7, [DOCUMENTARY, ANIMATION]);

/** An archived group holding an archived type: restoring the type alone keeps it unpickable. */
const OLD: ProjectTypeGroupView = {
  id: 'ptg_old',
  slug: 'old',
  name: { ar: 'قديم', en: 'Old formats' },
  archived: true,
  types: [item('pt_jingle', 'JINGLE', 'Jingle', true)],
};
const WITH_OLD: ProjectTypeTaxonomyView = { ...CACHED, groups: [...CACHED.groups, OLD] };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}
const duplicateOf = (existingTypeId: string) =>
  json(
    { code: 'PROJECT_TYPE_DUPLICATE', status: 409, title: 'Conflict', params: { existingTypeId } },
    409,
  );

const fetchMock = vi.fn<typeof fetch>();
/** What the server's list holds now (what a reload answers). */
let serverList: () => Response;
let answerWrite: () => Response;

function renderModal(type?: ProjectTypeItemView, view: ProjectTypeTaxonomyView = CACHED) {
  const client = createQueryClient();
  client.setQueryData(PROJECT_TYPE_QUERY_KEYS.list, view);
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <AntdApp>
        <ProjectTypeFormModal view={view} group={GENERAL} type={type} onClose={onClose} />
      </AntdApp>
    </QueryClientProvider>,
  );
  return { onClose };
}

async function relabel(en: string) {
  const user = userEvent.setup();
  const dialog = await screen.findByRole('dialog');
  const field = within(dialog).getByLabelText('English label');
  await user.clear(field);
  await user.type(field, en);
  await user.click(within(dialog).getByRole('button', { name: 'Save' }));
}

async function fillLabels(ar: string, en: string) {
  const user = userEvent.setup();
  const dialog = await screen.findByRole('dialog');
  await user.type(within(dialog).getByLabelText('Arabic label'), ar);
  await user.type(within(dialog).getByLabelText('English label'), en);
  return { user, dialog };
}

async function pick(user: ReturnType<typeof userEvent.setup>, field: string, option: string) {
  await user.click(screen.getByRole('combobox', { name: field }));
  await user.click(await screen.findByTitle(option));
}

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

vi.setConfig({ testTimeout: 20_000 });

describe('<ProjectTypeFormModal>', () => {
  beforeEach(() => {
    toastSuccess.mockReset();
    serverList = () => json(CACHED);
    answerWrite = () => json({ ...CACHED, revision: 8 });
    fetchMock.mockReset().mockImplementation(async (input, init) => {
      const url = String(input);
      if ((init?.method ?? 'GET') === 'GET' && url === API) return serverList();
      return answerWrite();
    });
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  describe('key preview', () => {
    it('numbers the key past a live type with another label', async () => {
      renderModal();
      const { dialog } = await fillLabels('ويب', 'Web');

      // WEB belongs to "Web series".
      expect(within(dialog).getByTestId('project-type-key')).toHaveTextContent('WEB_2');
    });

    it('warns that saving will offer a restore when an archived type holds the key', async () => {
      renderModal();
      const { dialog } = await fillLabels('فيلم وثائقي', 'documentary');

      expect(within(dialog).queryByTestId('project-type-key')).not.toBeInTheDocument();
      expect(within(dialog).getByTestId('project-type-key-note')).toHaveTextContent(
        'The archived type “Documentary” in Project types holds the key DOCUMENTARY. ' +
          'Saving will offer to restore it instead.',
      );
    });

    it('says when a live type already uses the name', async () => {
      renderModal();
      const { dialog } = await fillLabels('فيلم', 'feature  film');

      expect(within(dialog).getByTestId('project-type-key-note')).toHaveTextContent(
        '“Feature film” in Project types already uses this name.',
      );
    });

    it('says when the key falls back to TYPE', async () => {
      renderModal();
      const { dialog } = await fillLabels('نوع', 'ـــ');

      expect(within(dialog).getByTestId('project-type-key')).toHaveTextContent('TYPE');
      expect(dialog).toHaveTextContent('no Latin letter or digit');
    });
  });

  it('adds a type with the old value older apps show for it', async () => {
    const { onClose } = renderModal();
    const { user, dialog } = await fillLabels('مسرحية', 'Stage play');
    await user.click(within(dialog).getByRole('button', { name: 'Add type' }));
    expect(await within(dialog).findByText('Pick the closest old type')).toBeInTheDocument();
    expect(writes()).toEqual([]);

    await pick(user, 'Legacy value', 'Event (EVENT)');
    await user.click(within(dialog).getByRole('button', { name: 'Add type' }));

    await waitFor(() =>
      expect(writes()).toEqual([
        {
          method: 'POST',
          url: '/groups/ptg_general/types',
          body: { label: { ar: 'مسرحية', en: 'Stage play' }, legacyType: 'EVENT' },
        },
      ]),
    );
    expect(toastSuccess).toHaveBeenCalledWith('Added “Stage play” to Project types.');
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('changes the legacy value and the group of a type, sending only what changed', async () => {
    renderModal(ANIMATION);
    const user = userEvent.setup();
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByTestId('project-type-key')).toHaveTextContent('ANIMATION');

    await pick(user, 'Legacy value', 'Short film (SHORT_FILM)');
    await pick(user, 'Group', 'Online');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(writes()).toEqual([
        {
          method: 'PATCH',
          url: '/types/pt_animation',
          body: { legacyType: 'SHORT_FILM', groupId: 'ptg_online' },
        },
      ]),
    );
  });

  it('locks the legacy value older apps store as the type', async () => {
    renderModal(GENERAL.types.find((t) => t.key === 'FILM'));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByRole('combobox', { name: 'Legacy value' })).toBeDisabled();
    expect(dialog).toHaveTextContent(
      'Older app versions store FILM as this type, so it keeps FILM.',
    );
  });

  it('relabels a type with a locked legacy value, sending the label alone', async () => {
    renderModal(GENERAL.types.find((t) => t.key === 'FILM'));
    await relabel('Feature');

    await waitFor(() =>
      expect(writes()).toEqual([
        {
          method: 'PATCH',
          url: '/types/pt_film',
          body: { label: { ar: 'فيلم سينمائي', en: 'Feature' } },
        },
      ]),
    );
  });

  it('relabels a type when there is one group to move it to, sending the label alone', async () => {
    // The starting list: one group, so the form has no group field.
    renderModal(
      GENERAL.types.find((t) => t.key === 'TV'),
      SEED,
    );
    expect(screen.queryByRole('combobox', { name: 'Group' })).not.toBeInTheDocument();
    await relabel('Television');

    await waitFor(() =>
      expect(writes()).toEqual([
        {
          method: 'PATCH',
          url: '/types/pt_tv',
          body: { label: { ar: 'تلفزيون', en: 'Television' } },
        },
      ]),
    );
  });

  it('closes without a write when nothing changed', async () => {
    const { onClose } = renderModal(
      GENERAL.types.find((t) => t.key === 'TV'),
      SEED,
    );
    const user = userEvent.setup();
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(writes()).toEqual([]);
  });

  it('says when the archived type holding the key sits in an archived group', async () => {
    renderModal(undefined, WITH_OLD);
    const { dialog } = await fillLabels('جينجل', 'Jingle');

    expect(within(dialog).getByTestId('project-type-key-note')).toHaveTextContent(
      'The archived type “Jingle” in the archived group Old formats holds the key JINGLE. ' +
        'Saving will offer to restore both instead.',
    );
  });

  describe('a 409 duplicate', () => {
    it('restores the type and then its archived group, so the app can offer it again', async () => {
      serverList = () => json({ ...WITH_OLD, revision: 9 });
      answerWrite = () => duplicateOf('pt_jingle');
      const { onClose } = renderModal();
      const { user, dialog } = await fillLabels('جينجل', 'Jingle');
      await pick(user, 'Legacy value', 'Commercial (COMMERCIAL)');
      await user.click(within(dialog).getByRole('button', { name: 'Add type' }));

      expect(
        await within(dialog).findByText(
          '“Jingle” already exists in Old formats but is archived, and so is its group. ' +
            'Restore both instead.',
        ),
      ).toBeInTheDocument();
      answerWrite = () => json({ ...WITH_OLD, revision: 10 });
      await user.click(
        within(dialog).getByRole('button', { name: 'Restore Jingle and Old formats' }),
      );

      await waitFor(() =>
        expect(writes().slice(1)).toEqual([
          { method: 'PATCH', url: '/types/pt_jingle', body: { archived: false } },
          { method: 'PATCH', url: '/groups/ptg_old', body: { archived: false } },
        ]),
      );
      expect(toastSuccess).toHaveBeenCalledWith('Restored “Jingle” and its group “Old formats”.');
      await waitFor(() => expect(onClose).toHaveBeenCalled());
    });

    it('reloads the list and offers to restore a type our copy did not have yet', async () => {
      serverList = () => json(viewWith(9, [DOCUMENTARY, ANIMATION, STAGE]));
      answerWrite = () => duplicateOf('pt_stage');
      const { onClose } = renderModal();
      const before = listReads();
      const { user, dialog } = await fillLabels('مسرحية', 'Stage play');
      await pick(user, 'Legacy value', 'Event (EVENT)');
      await user.click(within(dialog).getByRole('button', { name: 'Add type' }));

      expect(
        await within(dialog).findByText(
          '“Stage play” already exists in Project types but is archived. Restore it instead.',
        ),
      ).toBeInTheDocument();
      expect(listReads()).toBe(before + 1);

      answerWrite = () => json(viewWith(10, [DOCUMENTARY, ANIMATION]));
      await user.click(within(dialog).getByRole('button', { name: 'Restore Stage play' }));
      await waitFor(() =>
        expect(writes().at(-1)).toEqual({
          method: 'PATCH',
          url: '/types/pt_stage',
          body: { archived: false },
        }),
      );
      expect(toastSuccess).toHaveBeenCalledWith('Restored “Stage play”.');
      await waitFor(() => expect(onClose).toHaveBeenCalled());
    });

    it('does not offer a restore when the server has the type live again', async () => {
      serverList = () => json(viewWith(9, [{ ...DOCUMENTARY, archived: false }, ANIMATION]));
      answerWrite = () => duplicateOf('pt_documentary');
      renderModal();
      const { user, dialog } = await fillLabels('وثائقي جديد', 'Docs');
      await pick(user, 'Legacy value', 'Film (FILM)');
      await user.click(within(dialog).getByRole('button', { name: 'Add type' }));

      expect(
        await within(dialog).findByText('“Documentary” already exists in Project types.'),
      ).toBeInTheDocument();
      expect(within(dialog).queryByRole('button', { name: /^Restore/ })).not.toBeInTheDocument();
    });

    it('does not trust the old copy when the reload fails', async () => {
      serverList = () => json({ title: 'Down' }, 503);
      answerWrite = () => duplicateOf('pt_documentary');
      renderModal();
      const { user, dialog } = await fillLabels('وثائقي جديد', 'Docs');
      await pick(user, 'Legacy value', 'Film (FILM)');
      await user.click(within(dialog).getByRole('button', { name: 'Add type' }));

      expect(
        await within(dialog).findByText('A project type or group with this name already exists.'),
      ).toBeInTheDocument();
      expect(within(dialog).queryByRole('button', { name: /^Restore/ })).toBeNull();
    });
  });
});
