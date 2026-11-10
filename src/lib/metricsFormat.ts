import {
  DEFAULT_METRICS_RANGE,
  MetricsRangeValues,
  type MetricsBucket,
  type MetricsRange,
} from '@/shared';

// Formatting and small maths for the Insights and Team pages. Pure and tested.

export const RANGE_PARAM = 'range';

export const RANGE_LABELS: Record<MetricsRange, string> = {
  '7d': '7D',
  '30d': '30D',
  '90d': '90D',
  '12m': '12M',
};

/** Words for "vs previous …" captions. */
export const RANGE_PERIOD: Record<MetricsRange, string> = {
  '7d': '7 days',
  '30d': '30 days',
  '90d': '90 days',
  '12m': '12 months',
};

export function parseRange(value: string | null | undefined): MetricsRange {
  return (MetricsRangeValues as readonly string[]).includes(value ?? '')
    ? (value as MetricsRange)
    : DEFAULT_METRICS_RANGE;
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const CALENDAR_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Axis label for a bucket that starts on Cairo calendar day `YYYY-MM-DD`:
 * day and week buckets read "3 NOV", month buckets "NOV" (plus the year in
 * January, so a 12-month axis shows where the year turns).
 */
export function formatBucketLabel(start: string, bucket: MetricsBucket): string {
  const match = CALENDAR_DAY.exec(start);
  if (!match) return start;
  const [, year, month, day] = match;
  const monthName = MONTHS[Number(month) - 1] ?? month;
  if (bucket === 'month') return monthName === 'JAN' ? `JAN ${year.slice(2)}` : monthName;
  return `${Number(day)} ${monthName}`;
}

/** Hours as a compact duration: 45M, 5.5H, 26H, 3.2D. */
export function formatHours(hours: number | null): string {
  if (hours === null || !Number.isFinite(hours)) return '—';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}M`;
  if (hours < 10) return `${Number(hours.toFixed(1))}H`;
  if (hours < 72) return `${Math.round(hours)}H`;
  return `${Number((hours / 24).toFixed(1))}D`;
}

export function formatPct(value: number | null): string {
  return value === null || !Number.isFinite(value) ? '—' : `${Math.round(value)}%`;
}

/** Step-to-step conversion, 0–100, or null when the earlier step is empty. */
export function conversionPct(from: number, to: number): number | null {
  if (!(from > 0)) return null;
  return (to / from) * 100;
}

export function formatRatio(value: number | null, digits = 1): string {
  return value === null || !Number.isFinite(value) ? '—' : value.toFixed(digits);
}

/** 0–1 intensity for colour scales; square-root so a single hot cell doesn't flatten the rest. */
export function intensity(value: number, max: number): number {
  if (!(max > 0) || !(value > 0)) return 0;
  return Math.min(1, Math.sqrt(value / max));
}
