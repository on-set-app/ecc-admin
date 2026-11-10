'use client';

import { KpiTile, KpiTileSkeleton, orderKpis } from '@/components/metrics/KpiTile';
import { Stagger, StaggerItem } from '@/components/motion';
import { RANGE_PERIOD } from '@/lib/metricsFormat';
import { KpiKeyValues, type MetricsOverview } from '@/shared';

import styles from './Insights.module.css';

const SPARK_HEIGHT = 36;

interface KpiTilesProps {
  overview: MetricsOverview | undefined;
}

export function KpiTiles({ overview }: KpiTilesProps) {
  if (!overview) {
    return (
      <div className={styles.kpiGrid} aria-busy="true">
        {KpiKeyValues.map((key) => (
          <div key={key} className={styles.kpiTile}>
            <KpiTileSkeleton sparkHeight={SPARK_HEIGHT} />
          </div>
        ))}
      </div>
    );
  }

  const tiles = orderKpis(overview.kpis);
  return (
    // Keyed by range so the entrance (and the spark bars' growth) replays on a
    // range switch, never on the 5-minute refresh.
    <Stagger key={overview.range} className={styles.kpiGrid}>
      {tiles.map((kpi) => (
        <StaggerItem key={kpi.key} className={styles.kpiTile}>
          <KpiTile kpi={kpi} period={RANGE_PERIOD[overview.range]} sparkHeight={SPARK_HEIGHT} />
        </StaggerItem>
      ))}
    </Stagger>
  );
}
