import { projectsByStatusPath, usersByRolePath } from '@/lib/routes';
import { KpiKeys, ProjectStatuses, Roles, type KpiKey } from '@/shared';

// KPI presentation shared by the Command Center strip and Insights tiles.

export interface KpiMeta {
  label: string;
  /** Where "View →" goes, when a list exists. */
  href: string | null;
  format: (n: number) => string;
}

const integer = (n: number): string => Math.round(n).toLocaleString('en-US');

const COMPACT_FROM = 10_000;
const compactEgp = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** "EGP 8,400", "EGP 1.2M". */
export function formatEgp(n: number): string {
  const rounded = Math.round(n);
  return `EGP ${Math.abs(rounded) >= COMPACT_FROM ? compactEgp.format(rounded) : integer(rounded)}`;
}

export const KPI_META: Record<KpiKey, KpiMeta> = {
  [KpiKeys.TALENT_SIGNUPS]: {
    label: 'Talent sign-ups',
    href: usersByRolePath(Roles.TALENT),
    format: integer,
  },
  [KpiKeys.PRODUCER_SIGNUPS]: {
    label: 'Producer sign-ups',
    href: usersByRolePath(Roles.PRODUCER),
    format: integer,
  },
  [KpiKeys.PROJECTS_PUBLISHED]: {
    label: 'Projects published',
    href: projectsByStatusPath(ProjectStatuses.PUBLISHED),
    format: integer,
  },
  [KpiKeys.APPLICATIONS]: { label: 'Applications', href: null, format: integer },
  [KpiKeys.BOOKINGS_ACCEPTED]: { label: 'Bookings accepted', href: null, format: integer },
  [KpiKeys.BOOKED_EGP]: { label: 'Booked value', href: null, format: formatEgp },
};

export type DeltaDirection = 'up' | 'down' | 'flat' | 'new';

export interface KpiDelta {
  direction: DeltaDirection;
  /** Whole-number percent change vs the previous period; null when undefined. */
  pct: number | null;
  /** "+12%", "−8%", "0%", "×41", "New". */
  label: string;
}

const MINUS = '−';
/** At or beyond this growth the delta reads as a multiplier. */
const MULTIPLIER_FROM_PCT = 1000;

export function kpiDelta(value: number, previous: number): KpiDelta {
  if (previous <= 0) {
    return value > 0
      ? { direction: 'new', pct: null, label: 'New' }
      : { direction: 'flat', pct: 0, label: '0%' };
  }
  const pct = Math.round(((value - previous) / previous) * 100);
  if (pct === 0) return { direction: 'flat', pct: 0, label: '0%' };
  // "+4000%" is noise; "×41" is the story.
  if (pct >= MULTIPLIER_FROM_PCT) {
    return { direction: 'up', pct, label: `×${Math.round(value / previous)}` };
  }
  return pct > 0
    ? { direction: 'up', pct, label: `+${pct}%` }
    : { direction: 'down', pct, label: `${MINUS}${Math.abs(pct)}%` };
}
