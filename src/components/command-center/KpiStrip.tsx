'use client';

import { useOverviewQuery } from '@/api/metrics';
import { KpiTile, KpiTileSkeleton, orderKpis } from '@/components/metrics/KpiTile';
import { ErrorState } from '@/components/metrics/States';
import { CountUp, Stagger, StaggerItem } from '@/components/motion';
import { RANGE_PERIOD } from '@/lib/metricsFormat';
import { KpiKeyValues, type MetricsOverview, type MetricsRange } from '@/shared';

import styles from './CommandCenter.module.css';

const STRIP_RANGE: MetricsRange = '7d';
const SPARK_HEIGHT = 28;

export function KpiStrip() {
  const overview = useOverviewQuery(STRIP_RANGE);

  return (
    <section className={styles.panel} aria-labelledby="kpi-heading">
      <header className={styles.panelHead}>
        <h2 id="kpi-heading" className={styles.panelTitle}>
          Last 7 days
        </h2>
        <span className={`${styles.panelSlate} slate-caps`}>vs previous 7</span>
      </header>

      {overview.isError ? (
        <ErrorState
          inset
          title="Couldn’t load the 7-day numbers."
          onRetry={() => void overview.refetch()}
          retrying={overview.isFetching}
        />
      ) : !overview.data ? (
        <div className={styles.kpiGrid} aria-busy="true">
          {KpiKeyValues.map((key) => (
            <div key={key} className={styles.kpiTile}>
              <KpiTileSkeleton sparkHeight={SPARK_HEIGHT} />
            </div>
          ))}
        </div>
      ) : (
        <>
          <Stagger className={styles.kpiGrid}>
            {orderKpis(overview.data.kpis).map((kpi) => (
              <StaggerItem key={kpi.key} className={styles.kpiTile}>
                <KpiTile kpi={kpi} period={RANGE_PERIOD[STRIP_RANGE]} sparkHeight={SPARK_HEIGHT} />
              </StaggerItem>
            ))}
          </Stagger>
          <Totals totals={overview.data.totals} />
        </>
      )}
    </section>
  );
}

const TOTAL_LABELS: { key: keyof MetricsOverview['totals']; label: string }[] = [
  { key: 'talent', label: 'Talent' },
  { key: 'producers', label: 'Producers' },
  { key: 'liveProjects', label: 'Live projects' },
  { key: 'openRoles', label: 'Open roles' },
];

/** Point-in-time counts: the size of the marketplace right now. */
function Totals({ totals }: { totals: MetricsOverview['totals'] }) {
  return (
    <div className={styles.totals}>
      <span className={`${styles.totalsSlate} slate-caps`}>On the platform now</span>
      <dl className={styles.totalsList}>
        {TOTAL_LABELS.map(({ key, label }) => (
          <div key={key} className={styles.total}>
            <dt className="slate-caps">{label}</dt>
            <dd>
              <CountUp value={totals[key]} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
