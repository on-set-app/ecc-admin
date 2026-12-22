import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App as AntdApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SKILL_TAXONOMY_QUERY_KEYS } from '@/api/skillTaxonomy';
import { createQueryClient } from '@/lib/queryClient';
import {
  SKILL_TAXONOMY_SEED,
  type SkillTaxonomyView,
  type SkillUsageResponse,
} from '@/shared/taxonomy/skill-taxonomy';

import { SkillsPage } from './SkillsPage';

// The page writes ?group= / ?q= with history.replaceState; read them back
// from the location the way Next's useSearchParams would.
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
  usePathname: () => '/skills',
}));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

const API = 'http://localhost:3000/v1/admin/skill-taxonomy';
const TAXONOMY: SkillTaxonomyView = { ...SKILL_TAXONOMY_SEED, revision: 12 };
// Seed ids: Performance is skg_perform; its one untitled PRO section is
// sks_perform_0; Improvisation and Crying on cue are its first two skills.
const IMPROV = 'sk_perform_0_0';
const CRYING = 'sk_perform_0_1';
const USAGE: SkillUsageResponse = {
  bySkillId: { [IMPROV]: { talents: 4, roles: 1, leveledPicks: 3 } },
};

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
      method: init?.method,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    }));
}

function renderPage(): QueryClient {
  const client = createQueryClient();
  render(
    <QueryClientProvider client={client}>
      <AntdApp>
        <SkillsPage />
      </AntdApp>
    </QueryClientProvider>,
  );
  return client;
}

/** What the server would answer to a skills reorder: that section in the new order. */
function reordered(url: string, ids: string[]): SkillTaxonomyView {
  const sectionId = decodeURIComponent(url.split('/sections/')[1].split('/')[0]);
  return {
    ...TAXONOMY,
    revision: TAXONOMY.revision + 1,
    groups: TAXONOMY.groups.map((group) => ({
      ...group,
      sections: group.sections.map((section) =>
        section.id === sectionId
          ? { ...section, skills: ids.map((id) => section.skills.find((k) => k.id === id)!) }
          : section,
      ),
    })),
  };
}

/** Set per test: a failing status makes the taxonomy read fail. */
let treeStatus = 200;
/** Set per test: what the taxonomy read answers. */
let tree: SkillTaxonomyView = TAXONOMY;

// Full antd trees with ~10 table rows: role queries are slow under jsdom.
vi.setConfig({ testTimeout: 20_000 });

describe('<SkillsPage>', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/skills');
    treeStatus = 200;
    tree = TAXONOMY;
    fetchMock.mockReset().mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (method === 'GET' && url.endsWith('/usage')) return json(USAGE);
      if (method === 'GET') {
        return treeStatus === 200
          ? json(tree)
          : json({ code: 'INTERNAL_ERROR', status: treeStatus, title: 'Boom' }, treeStatus);
      }
      if (url.endsWith('/skills-order'))
        return json(reordered(url, JSON.parse(String(init?.body)).ids));
      return json({ ...TAXONOMY, revision: 13 });
    });
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('lists the groups in order and opens the first one', async () => {
    renderPage();

    const rail = await screen.findByRole('navigation', { name: 'Skill groups' });
    const names = within(rail)
      .getAllByRole('button', { name: /skills?/i })
      .map((b) => b.textContent ?? '');
    expect(names[0]).toMatch(/^Performance/);
    expect(names[1]).toMatch(/^Voice & languages/);
    expect(screen.getByRole('heading', { level: 2, name: 'Performance' })).toBeInTheDocument();
    expect(screen.getByText('Configure · revision 12')).toBeInTheDocument();
    // A group with skills cannot be deleted.
    expect(screen.getByRole('button', { name: /Delete$/ })).toBeDisabled();
  });

  it('blocks deleting a skill in use and allows an unused one', async () => {
    renderPage();

    expect(
      await screen.findByRole('button', {
        name: 'Used by 4 talents · 1 role. Archive it instead.',
      }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Delete Crying on cue' })).toBeEnabled();
  });

  it('moves a skill down by sending the section’s whole new order', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Move Improvisation down' }));

    await waitFor(() => expect(writes()).toHaveLength(1));
    const [write] = writes();
    expect(write.method).toBe('PUT');
    expect(write.url).toBe('/sections/sks_perform_0/skills-order');
    expect(write.body.ids.slice(0, 2)).toEqual([CRYING, IMPROV]);
    expect(write.body.ids).toHaveLength(TAXONOMY.groups[0].sections[0].skills.length);
  });

  it('refuses a duplicate Arabic label before sending anything', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: /Add skill$/ }));
    await user.type(await screen.findByLabelText('Arabic label'), 'ارتجال');
    await user.type(screen.getByLabelText('English label'), 'Impro');
    await user.click(screen.getAllByRole('button', { name: /Add skill$/ }).at(-1)!);

    expect(
      await screen.findByText('“Improvisation” already exists in Performance.'),
    ).toBeInTheDocument();
    expect(writes()).toEqual([]);
  });

  it('creates a skill with labels folded the way the server stores them', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: /Add skill$/ }));
    await user.type(await screen.findByLabelText('Arabic label'), '  غطس   حر ');
    await user.type(screen.getByLabelText('English label'), 'Free  diving');
    await user.click(screen.getByRole('checkbox', { name: /safety-sensitive/i }));
    await user.click(screen.getAllByRole('button', { name: /Add skill$/ }).at(-1)!);

    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toEqual({
      url: '/sections/sks_perform_0/skills',
      method: 'POST',
      body: { label: { ar: 'غطس حر', en: 'Free diving' }, warn: true, hideForKids: false },
    });
  });

  it('says how many stored levels a scale change would clear', async () => {
    const user = userEvent.setup();
    renderPage();

    // Wait for usage so the count is known.
    await screen.findByRole('button', { name: /^Used by 4 talents/ });
    await user.click(screen.getByRole('button', { name: 'Edit section Untitled section' }));
    await user.click(await screen.findByRole('radio', { name: /^No levels/ }));

    expect(await screen.findByText('3 stored levels will be cleared')).toBeInTheDocument();
  });

  it("offers every level scale with each current rung's label and stored value", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Edit section Untitled section' }));
    const picker = await screen.findByRole('radiogroup', { name: 'Level scale' });
    const radios = within(picker).getAllByRole('radio');
    expect(
      radios.map((radio) => radio.closest('label')?.querySelector('strong')?.textContent),
    ).toEqual([
      'No levels',
      'Language level',
      'Proficiency level',
      'Professional background',
      'Driving licence',
      'Stunt qualification',
      'Accent performance',
    ]);
    // The seed's Performance section is on the proficiency scale.
    expect(within(picker).getByRole('radio', { name: /^Proficiency level/ })).toBeChecked();

    const licence = within(picker).getByTestId('level-scale-LICENCE');
    expect(
      within(licence)
        .getAllByRole('listitem')
        .map((rung) => rung.textContent),
    ).toEqual(['Noneمن غير رخصة', 'Expiredرخصة منتهية', 'Validمعايا رخصة']);
  });

  it("sets a section's scale to one of the new ones", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Edit section Untitled section' }));
    await user.click(await screen.findByRole('radio', { name: /^Professional background/ }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(writes()).toEqual([
        { url: '/sections/sks_perform_0', method: 'PATCH', body: { levels: 'BACKGROUND' } },
      ]),
    );
  });

  it("shows a section's ladder from the taxonomy's level scales", async () => {
    tree = {
      ...TAXONOMY,
      levelScales: TAXONOMY.levelScales.map((scale) =>
        scale.key === 'PRO'
          ? {
              ...scale,
              levels: scale.levels.map((l, i) => ({
                ...l,
                label: { ...l.label, en: `Step ${i + 1}` },
              })),
            }
          : scale,
      ),
    };
    renderPage();

    // Steps 2 and 5 are the legacy Hobby and Professional: valid, but off the ladder.
    expect(
      await screen.findByText(/Proficiency level: Step 1 · Step 3 · Step 4$/),
    ).toBeInTheDocument();
  });

  it('searches across groups and jumps to a result’s group', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(await screen.findByRole('textbox', { name: 'Find a skill' }), 'dubbing');

    expect(
      await screen.findByRole('heading', { level: 2, name: '1 skill matches “dubbing”' }),
    ).toBeInTheDocument();
    // Round 4 set 3 brought voice acting back: the seed's voice skills are live again.
    const row = screen.getByText('Dubbing').closest('tr')!;
    expect(within(row).queryByText('Archived')).not.toBeInTheDocument();
    expect(within(row).getByRole('button', { name: 'Archive Dubbing' })).toBeInTheDocument();

    await user.click(within(row).getByRole('button', { name: 'Voice & languages › Voice skills' }));
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Voice & languages' }),
    ).toBeInTheDocument();
  });

  it('keeps focus on a moved arrow, even at the new edge, and announces the position', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Move Crying on cue up' }));

    const count = TAXONOMY.groups[0].sections[0].skills.length;
    expect(await screen.findByTestId('skills-live')).toHaveTextContent(
      `Crying on cue moved to position 1 of ${count}`,
    );
    const arrow = screen.getByRole('button', { name: 'Move Crying on cue up' });
    expect(arrow).toHaveAttribute('aria-disabled', 'true');
    expect(arrow).toHaveFocus();
  });

  it('ignores a press on an arrow that cannot move', async () => {
    const user = userEvent.setup();
    renderPage();

    const arrow = await screen.findByRole('button', { name: 'Move Improvisation up' });
    expect(arrow).toHaveAttribute('aria-disabled', 'true');
    expect(arrow).toBeEnabled();
    await user.click(arrow);

    expect(writes()).toEqual([]);
  });

  it('keeps the workspace, an open form and its input when a background refresh fails', async () => {
    const user = userEvent.setup();
    const client = renderPage();

    await user.click(await screen.findByRole('button', { name: /New group$/ }));
    await user.type(await screen.findByLabelText('English name'), 'Circus');

    treeStatus = 500;
    await act(() => client.refetchQueries({ queryKey: SKILL_TAXONOMY_QUERY_KEYS.tree }));

    expect(await screen.findByText('Could not refresh the skills taxonomy')).toBeInTheDocument();
    expect(screen.getByLabelText('English name')).toHaveValue('Circus');
    expect(screen.getByRole('heading', { level: 2, name: 'Performance' })).toBeInTheDocument();
  });

  it('blocks the page only when the first load fails', async () => {
    treeStatus = 500;
    renderPage();

    expect(await screen.findByText('Could not load the skills taxonomy')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Retry$/ })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Skill groups' })).not.toBeInTheDocument();
  });
});
