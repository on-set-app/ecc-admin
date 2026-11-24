import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App as AntdApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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

function renderPage() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <AntdApp>
        <SkillsPage />
      </AntdApp>
    </QueryClientProvider>,
  );
}

// Full antd trees with ~10 table rows: role queries are slow under jsdom.
vi.setConfig({ testTimeout: 20_000 });

describe('<SkillsPage>', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/skills');
    fetchMock.mockReset().mockImplementation(async (input, init) => {
      const url = String(input);
      if ((init?.method ?? 'GET') === 'GET') return json(url.endsWith('/usage') ? USAGE : TAXONOMY);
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
    await user.click(await screen.findByRole('combobox', { name: 'Level scale' }));
    await user.click(await screen.findByTitle('No levels'));

    expect(await screen.findByText('3 stored levels will be cleared')).toBeInTheDocument();
  });

  it('searches across groups and jumps to a result’s group', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(await screen.findByRole('textbox', { name: 'Find a skill' }), 'dubbing');

    expect(
      await screen.findByRole('heading', { level: 2, name: '1 skill matches “dubbing”' }),
    ).toBeInTheDocument();
    const row = screen.getByText('Dubbing').closest('tr')!;
    expect(within(row).getByText('Archived')).toBeInTheDocument();
    expect(within(row).getByRole('button', { name: 'Restore Dubbing' })).toBeInTheDocument();

    await user.click(within(row).getByRole('button', { name: 'Voice & languages › Voice skills' }));
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Voice & languages' }),
    ).toBeInTheDocument();
  });
});
