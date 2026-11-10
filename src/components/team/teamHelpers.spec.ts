import { describe, expect, it } from 'vitest';

import type { TeamDecisionSpeed } from '@/shared';

import {
  heatmapCellLabel,
  heatmapMax,
  hourLabel,
  slaFor,
  speedDomainMax,
  speedScale,
  speedTicks,
  summarizeHeatmap,
} from './teamHelpers';

const empty = () => Array.from({ length: 7 }, () => Array<number>(24).fill(0));

describe('heatmap labels', () => {
  it('starts the week on Saturday and pluralises decisions', () => {
    expect(heatmapCellLabel(0, 9, 1)).toBe('Sat 09:00 · 1 decision');
    expect(heatmapCellLabel(1, 14, 6)).toBe('Sun 14:00 · 6 decisions');
    expect(heatmapCellLabel(6, 23, 0)).toBe('Fri 23:00 · 0 decisions');
    expect(hourLabel(0)).toBe('00:00');
  });
});

describe('heatmap scale input', () => {
  it('finds the busiest cell and the total', () => {
    const grid = empty();
    grid[1][14] = 6;
    grid[3][10] = 2;
    expect(heatmapMax(grid)).toBe(6);
    expect(summarizeHeatmap(grid)).toEqual({ total: 8, peak: { row: 1, hour: 14, value: 6 } });
  });

  it('has no peak when nobody decided anything', () => {
    expect(heatmapMax(empty())).toBe(0);
    expect(summarizeHeatmap(empty())).toEqual({ total: 0, peak: null });
  });
});

describe('speed scale', () => {
  const speed = (queue: TeamDecisionSpeed['queue'], median: number | null, p90: number | null) => ({
    queue,
    decided: 3,
    medianHours: median,
    p90Hours: p90,
    withinSlaPct: null,
  });

  it('covers the slowest p90 and every SLA, with headroom', () => {
    expect(speedDomainMax([speed('reports', 2, 30)])).toBeCloseTo(33.6);
    // Verifications SLA (48 h) beats a fast p90.
    expect(speedDomainMax([speed('verifications', 1, 4)])).toBeCloseTo(48 * 1.12);
    expect(slaFor({ queue: 'projects' })).toBe(24);
  });

  it('maps hours onto a clamped 0–100 track with clock-friendly ticks', () => {
    const scale = speedScale(48);
    expect(scale(24)).toBe(50);
    expect(scale(96)).toBe(100);
    expect(speedTicks(53.76)).toEqual([0, 12, 24, 36, 48]);
    expect(speedTicks(4.5)).toEqual([0, 1, 2, 3, 4]);
    expect(speedTicks(26.9)).toEqual([0, 6, 12, 18, 24]);
  });
});
