'use client';

import Link from 'next/link';

import { SparkBars } from '@/components/charts';
import { CountUp } from '@/components/motion';
import { KPI_META, kpiDelta } from '@/lib/kpi';
import { KpiKeyValues, type Kpi } from '@/shared';

import styles from './KpiTile.module.css';
import { SkeletonBar } from './States';

export function orderKpis(kpis: readonly Kpi[]): Kpi[] {
  return KpiKeyValues.flatMap((key) => kpis.filter((k) => k.key === key));
}

interface KpiTileProps {
  kpi: Kpi;
  /** "7 days", "30 days"… for the previous-period tooltip. */
  period: string;
  sparkHeight?: number;
}

/**
 * One KPI: label (+ View → where a list exists), value via CountUp, delta vs
 * the previous period (green up, neutral down, never red), spark bars.
 * Shared by the Command Center strip and Insights. The tile's box (padding,
 * hairlines) belongs to the grid that places it.
 */
export function KpiTile({ kpi, period, sparkHeight = 32 }: KpiTileProps) {
  const meta = KPI_META[kpi.key];
  const delta = kpiDelta(kpi.value, kpi.previous);
  return (
    <>
      <div className={styles.top}>
        <span className={styles.label}>{meta.label}</span>
        {meta.href && (
          <Link href={meta.href} className={styles.view} aria-label={`View ${meta.label}`}>
            View <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
      <div className={styles.valueRow}>
        <CountUp value={kpi.value} format={meta.format} className={styles.value} />
        <span
          className={`${styles.delta} slate-caps`}
          data-direction={delta.direction}
          title={`Previous ${period}: ${meta.format(kpi.previous)}`}
        >
          {delta.label}
          <span className="sr-only"> vs the previous {period}</span>
        </span>
      </div>
      <SparkBars
        values={kpi.series}
        height={sparkHeight}
        padding={kpi.series.length > 14 ? 0.18 : 0.28}
        className={styles.spark}
        ariaLabel={`${meta.label} per bucket: ${kpi.series.join(', ')}`}
      />
    </>
  );
}

export function KpiTileSkeleton({ sparkHeight = 32 }: { sparkHeight?: number }) {
  return (
    <>
      <SkeletonBar width="55%" height={10} />
      <SkeletonBar width="40%" height={26} style={{ marginTop: 12 }} />
      <SkeletonBar width="100%" height={sparkHeight} style={{ marginTop: 14 }} />
    </>
  );
}
