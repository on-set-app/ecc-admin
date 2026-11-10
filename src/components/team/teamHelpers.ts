import { scaleLinear } from '@visx/scale';

import { ADMIN_QUEUE_SLA_HOURS, type TeamDecisionSpeed } from '@/shared';

// Team page maths: the 7×24 heatmap (rows start Saturday, Cairo hours) and
// the shared hour scale for the speed dumbbells.

/** Row 0 is Saturday — the Egyptian week start, matching the API. */
export const HEATMAP_DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const;
export const HEATMAP_HOURS = 24;
export const HEATMAP_HOUR_LABEL_EVERY = 3;

export function hourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

/** "Sun 14:00 · 6 decisions" */
export function heatmapCellLabel(row: number, hour: number, value: number): string {
  const day = HEATMAP_DAYS[row] ?? '?';
  return `${day} ${hourLabel(hour)} · ${value} ${value === 1 ? 'decision' : 'decisions'}`;
}

export function heatmapMax(grid: readonly (readonly number[])[]): number {
  return grid.reduce((max, row) => row.reduce((m, v) => Math.max(m, v), max), 0);
}

export interface HeatmapSummary {
  total: number;
  /** Busiest cell, or null when there were no decisions. */
  peak: { row: number; hour: number; value: number } | null;
}

export function summarizeHeatmap(grid: readonly (readonly number[])[]): HeatmapSummary {
  let total = 0;
  let peak: HeatmapSummary['peak'] = null;
  grid.forEach((row, r) =>
    row.forEach((value, hour) => {
      total += value;
      if (value > 0 && (!peak || value > peak.value)) peak = { row: r, hour, value };
    }),
  );
  return { total, peak };
}

/** Hours the dumbbell axis must cover: every p90 and every SLA, with headroom. */
export function speedDomainMax(speed: readonly TeamDecisionSpeed[]): number {
  const values = speed.flatMap((s) => [s.p90Hours ?? 0, s.medianHours ?? 0, slaFor(s)]);
  return Math.max(1, ...values) * 1.12;
}

export function slaFor(speed: Pick<TeamDecisionSpeed, 'queue'>): number {
  return ADMIN_QUEUE_SLA_HOURS[speed.queue];
}

/** 0–100 position on the dumbbell track. */
export function speedScale(domainMax: number) {
  return scaleLinear<number>({ domain: [0, domainMax], range: [0, 100], clamp: true });
}

const HOUR_STEPS = [1, 2, 3, 6, 12, 24, 48, 72, 168] as const;
const MAX_TICK_INTERVALS = 5;

/** Axis ticks on clock-friendly steps (1, 2, 3, 6, 12, 24 h…), at most ~6 of them. */
export function speedTicks(domainMax: number): number[] {
  const step =
    HOUR_STEPS.find((s) => domainMax / s <= MAX_TICK_INTERVALS) ??
    HOUR_STEPS[HOUR_STEPS.length - 1];
  return Array.from({ length: Math.floor(domainMax / step) + 1 }, (_, i) => i * step);
}
