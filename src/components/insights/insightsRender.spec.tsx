import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DecisionHeatmap } from '@/components/team/DecisionHeatmap';
import type { MetricsGeo } from '@/shared';
import { EgyptGovernorates } from '@/shared/taxonomy/egypt';

vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return { ...actual, useReducedMotion: () => true };
});

import { stepLink } from './Funnel';
import { HexMap } from './HexMap';

const geo: MetricsGeo = {
  rows: EgyptGovernorates.map((governorate) => ({
    governorate,
    talent: governorate === 'Cairo' ? 120 : governorate === 'Giza' ? 40 : 0,
    producers: 0,
    liveProjects: 0,
  })),
  generatedAt: '2026-11-10T10:00:00Z',
};

describe('HexMap', () => {
  it('draws all 27 governorates and ranks the top ones', () => {
    const { container } = render(
      <HexMap geo={geo} metric="talent" onMetricChange={() => undefined} />,
    );
    expect(container.querySelectorAll('[data-governorate]')).toHaveLength(27);
    expect(screen.getByRole('listitem', { name: 'Cairo: 120 talent' })).toBeInTheDocument();
    const top = screen.getAllByRole('listitem').filter((el) => el.tagName === 'LI');
    expect(top.map((li) => li.textContent)).toEqual(['01Cairo12075%', '02Giza4025%']);
  });

  it('shows the tooltip when a cell gets keyboard focus', () => {
    render(<HexMap geo={geo} metric="talent" onMetricChange={() => undefined} />);
    fireEvent.focus(screen.getByRole('listitem', { name: 'Giza: 40 talent' }));
    expect(screen.getByText('Share')).toBeInTheDocument();
  });

  it('reads live projects for the projects metric', () => {
    const projects = {
      ...geo,
      rows: geo.rows.map((r) => ({ ...r, liveProjects: r.governorate === 'Luxor' ? 3 : 0 })),
    };
    render(<HexMap geo={projects} metric="projects" onMetricChange={() => undefined} />);
    expect(screen.getByRole('listitem', { name: 'Luxor: 3 live projects' })).toBeInTheDocument();
  });

  it('says so when the metric has no data', () => {
    render(
      <HexMap
        geo={{ ...geo, rows: geo.rows.map((r) => ({ ...r, talent: 0 })) }}
        metric="talent"
        onMetricChange={() => undefined}
      />,
    );
    expect(screen.getByText('No talent with a governorate yet.')).toBeInTheDocument();
  });
});

describe('DecisionHeatmap', () => {
  const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  grid[1][14] = 6;

  it('renders 7 × 24 cells with Saturday first and one tab stop', () => {
    const { container } = render(<DecisionHeatmap heatmap={grid} range="30d" />);
    const cells = container.querySelectorAll('[role="gridcell"]');
    expect(cells).toHaveLength(168);
    expect(container.querySelectorAll('[role="gridcell"][tabindex="0"]')).toHaveLength(1);
    expect(screen.getAllByRole('rowheader')[0]).toHaveTextContent('Sat');
    expect(screen.getByRole('gridcell', { name: 'Sun 14:00 · 6 decisions' })).toBeInTheDocument();
    expect(screen.getByText('Sun 14:00')).toBeInTheDocument();
  });

  it('moves focus with the arrow keys and shows that cell’s tooltip', () => {
    render(<DecisionHeatmap heatmap={grid} range="30d" />);
    const start = screen.getByRole('gridcell', { name: 'Sat 09:00 · 0 decisions' });
    start.focus();
    fireEvent.keyDown(start, { key: 'ArrowDown' });
    fireEvent.keyDown(document.activeElement as Element, { key: 'End' });
    expect(document.activeElement).toHaveAttribute('aria-label', 'Sun 23:00 · 0 decisions');
    expect(screen.getAllByText('Sun 23:00 · 0 decisions').length).toBeGreaterThan(0);
  });
});

describe('funnel step links', () => {
  it('reads roles → applications as a ratio and later steps as conversion', () => {
    expect(stepLink('rolesOpened', 62, 388, 625.8)).toBe('6.3 per role opened');
    expect(stepLink('rolesOpened', 0, 5, null)).toBe('—');
    expect(stepLink('applications', 388, 96, 24.7)).toBe('25% of applications');
    expect(stepLink('bookingsIssued', 0, 0, null)).toBe('— of offers sent');
  });
});
