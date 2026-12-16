import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createQueryClient } from '@/lib/queryClient';
import type { AdminProjectListItem } from '@/shared';
import { PROJECT_TYPE_TAXONOMY_SEED as SEED } from '@/shared/taxonomy/project-type-seed';
import type { ProjectTypeTaxonomyView } from '@/shared/taxonomy/project-types';

import ProjectsPage from './page';

vi.mock('next/navigation', async () => (await import('@/test/urlRouter')).navigation);

const API = 'http://localhost:3000/v1/admin/projects';
const TYPES_API = 'http://localhost:3000/v1/admin/project-types';

const GENERAL = SEED.groups[0]!;
/** The seed with Music video archived. */
const TYPES: ProjectTypeTaxonomyView = {
  revision: 4,
  groups: [
    {
      ...GENERAL,
      types: GENERAL.types.map((t) => (t.key === 'MUSIC_VIDEO' ? { ...t, archived: true } : t)),
    },
  ],
};

const project = (id: string, title: string, typeKey: string) =>
  ({
    id,
    title,
    type: 'FILM',
    typeKey,
    city: 'Cairo',
    governorate: 'Cairo',
    roles: [],
    status: 'PENDING_REVIEW',
    edited: false,
    hiddenAt: null,
    updatedAt: '2026-12-10T10:00:00.000Z',
  }) as unknown as AdminProjectListItem;

const PROJECTS = [
  project('p1', 'Crossroads', 'FILM'),
  project('p2', 'Night drive', 'MUSIC_VIDEO'),
  project('p3', 'Stage door', 'STAGE_PLAY'),
];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const fetchMock = vi.fn<typeof fetch>();

function renderPage() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <ProjectsPage />
    </QueryClientProvider>,
  );
}

const typeCell = async (title: string) => {
  const row = (await screen.findByText(title)).closest('tr')!;
  return within(row).getAllByRole('cell')[1]!;
};

describe('/projects', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/projects');
    fetchMock.mockReset().mockImplementation(async (input) => {
      const url = String(input);
      if (url === TYPES_API) return json(TYPES);
      if (url.startsWith(API)) return json(PROJECTS);
      return json({ title: 'Not found' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("names each project's type from the project type list", async () => {
    renderPage();

    expect(await screen.findByText('Feature film')).toBeInTheDocument();
    expect(await typeCell('Crossroads')).toHaveTextContent('Feature film');
    expect(await typeCell('Night drive')).toHaveTextContent('Music video (archived)');
    // A key the list does not have shows humanized.
    expect(await typeCell('Stage door')).toHaveTextContent('Stage play');
  });
});
