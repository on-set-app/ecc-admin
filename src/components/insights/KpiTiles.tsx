'use client';

import Link from 'next/link';

import { SparkBars } from '@/components/charts';
import { SkeletonBar } from '@/components/metrics/States';
import { CountUp, Stagger, StaggerItem } from '@/components/motion';
import { KPI_META, kpiDelta } from '@/lib/kpi';
import { RANGE_PERIOD } from '@/lib/metricsFormat';
import { KpiKeyValues, type Kpi, type MetricsOverview } from '@/shared';

import styles from './Insights.module.css';

interface KpiTilesProps {
  overview: MetricsOverview | undefined;
}

export function KpiTiles({ overview }: KpiTilesProps) {
  if (!overview) {
    return (
      <div className={styles.kpiGrid} aria-busy="true">
        {KpiKeyValues.map((key) => (
          <div key={key} className={styles.kpiTile}>
            <SkeletonBar width="50%" height={10} />
            <SkeletonBar width="45%" height={30} style={{ marginTop: 12 }} />
            <SkeletonBar width="100%" height={36} style={{ marginTop: 16 }} />
          </div>
        ))}
      </div>
    );
  }

  const tiles = KpiKeyValues.flatMap((key) => overview.kpis.filter((k) => k.key === key));
  return (
    // Keyed by range so the entrance (and the spark bars' growth) replays on a
    // range switch, never on the 5-minute refresh.
    <Stagger key={overview.range} className={styles.kpiGrid}>
      {tiles.map((kpi) => (
        <StaggerItem key={kpi.key} className={styles.kpiTile}>
          <KpiTile kpi={kpi} period={RANGE_PERIOD[overview.range]} />
        </StaggerItem>
      ))}
    </Stagger>
  );
}

function KpiTile({ kpi, period }: { kpi: Kpi; period: string }) {
  const meta = KPI_META[kpi.key];
  const delta = kpiDelta(kpi.value, kpi.previous);
  return (
    <>
      <div className={styles.kpiTop}>
        <span className={styles.kpiLabel}>{meta.label}</span>
        {meta.href && (
          <Link href={meta.href} className={styles.kpiView} aria-label={`View ${meta.label}`}>
            View <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
      <CountUp value={kpi.value} format={meta.format} className={styles.kpiValue} />
      <span
        className={`${styles.kpiDelta} slate-caps`}
        data-direction={delta.direction}
        title={`Previous ${period}: ${meta.format(kpi.previous)}`}
      >
        {delta.label}
        <span className={styles.kpiDeltaCaption}> vs prev.</span>
      </span>
      <SparkBars
        values={kpi.series}
        height={36}
        padding={kpi.series.length > 14 ? 0.18 : 0.28}
        className={styles.kpiSpark}
        ariaLabel={`${meta.label} per bucket: ${kpi.series.join(', ')}`}
      />
    </>
  );
}
