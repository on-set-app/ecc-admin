import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DecisionHeatmap } from '@/components/team/DecisionHeatmap';
import type { MetricsGeo } from '@/shared';
import { EgyptGovernorates } from '@/shared/taxonomy/egypt';

vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return { ...actual, useReducedMotion: () => true };
});

import { funnelStepNote } from './Funnel';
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

  it('is one tab stop; arrow keys move between governorates', () => {
    const { container } = render(
      <HexMap geo={geo} metric="talent" onMetricChange={() => undefined} />,
    );
    expect(container.querySelectorAll('[data-governorate][tabindex="0"]')).toHaveLength(1);
    const cairo = screen.getByRole('listitem', { name: 'Cairo: 120 talent' });
    cairo.focus();
    fireEvent.keyDown(cairo, { key: 'ArrowUp' });
    expect(document.activeElement).toHaveAttribute('data-governorate', 'Qalyubia');
    fireEvent.keyDown(document.activeElement as Element, { key: 'End' });
    expect(document.activeElement).toHaveAttribute('data-governorate', 'Aswan');
    expect(container.querySelectorAll('[data-governorate][tabindex="0"]')).toHaveLength(1);
  });

  it('lists every governorate in a table for screen readers', () => {
    render(<HexMap geo={geo} metric="talent" onMetricChange={() => undefined} />);
    const table = screen.getByRole('table', { name: 'Talent by governorate' });
    expect(table.querySelectorAll('tbody tr')).toHaveLength(27);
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

describe('funnel step notes', () => {
  const steps = (values: number[]) =>
    (
      [
        'rolesOpened',
        'applications',
        'shortlisted',
        'bookingsIssued',
        'bookingsAccepted',
        'bookingsCompleted',
      ] as const
    ).map((key, i) => ({ key, value: values[i] }));

  it('measures applications per role and offers against applications (they can skip the shortlist)', () => {
    // Real dev data: 49 offers from 44 shortlisted used to read "111% of shortlisted".
    const s = steps([66, 88, 44, 49, 25, 1]);
    expect(funnelStepNote('rolesOpened', s)).toBeNull();
    expect(funnelStepNote('applications', s)).toBe('1.3 per role opened');
    expect(funnelStepNote('shortlisted', s)).toBe('50% of applications');
    expect(funnelStepNote('bookingsIssued', s)).toBe('56% of applications');
    expect(funnelStepNote('bookingsAccepted', s)).toBe('51% of offers sent');
    expect(funnelStepNote('bookingsCompleted', s)).toBe('4% of offers accepted');
  });

  it('never shows a share above 100%', () => {
    const s = steps([10, 20, 5, 4, 6, 1]);
    expect(funnelStepNote('bookingsAccepted', s)).toBe('×1.5 vs offers sent');
  });

  it('says nothing against an empty base', () => {
    const s = steps([0, 3, 0, 0, 0, 0]);
    expect(funnelStepNote('applications', s)).toBeNull();
    expect(funnelStepNote('bookingsAccepted', s)).toBeNull();
  });
});
