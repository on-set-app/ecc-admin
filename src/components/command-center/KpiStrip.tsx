'use client';

import { useOverviewQuery } from '@/api/metrics';
import { SparkBars } from '@/components/charts';
import { CountUp, Stagger, StaggerItem } from '@/components/motion';
import { KPI_META, kpiDelta } from '@/lib/kpi';
import { KpiKeyValues, type Kpi, type MetricsOverview, type MetricsRange } from '@/shared';

import styles from './CommandCenter.module.css';
import { ErrorState, SkeletonBar } from '@/components/metrics/States';

const STRIP_RANGE: MetricsRange = '7d';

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
              <SkeletonBar width="55%" height={10} />
              <SkeletonBar width="40%" height={26} style={{ marginTop: 12 }} />
              <SkeletonBar width="100%" height={28} style={{ marginTop: 14 }} />
            </div>
          ))}
        </div>
      ) : (
        <>
          <Stagger className={styles.kpiGrid}>
            {orderKpis(overview.data.kpis).map((kpi) => (
              <StaggerItem key={kpi.key} className={styles.kpiTile}>
                <KpiTile kpi={kpi} />
              </StaggerItem>
            ))}
          </Stagger>
          <Totals totals={overview.data.totals} />
        </>
      )}
    </section>
  );
}

function orderKpis(kpis: readonly Kpi[]): Kpi[] {
  return KpiKeyValues.flatMap((key) => kpis.filter((k) => k.key === key));
}

function KpiTile({ kpi }: { kpi: Kpi }) {
  const meta = KPI_META[kpi.key];
  const delta = kpiDelta(kpi.value, kpi.previous);
  return (
    <>
      <span className={styles.kpiLabel}>{meta.label}</span>
      <div className={styles.kpiValueRow}>
        <CountUp value={kpi.value} format={meta.format} className={styles.kpiValue} />
        <span
          className={`${styles.kpiDelta} slate-caps`}
          data-direction={delta.direction}
          title={`Previous 7 days: ${meta.format(kpi.previous)}`}
        >
          {delta.label}
        </span>
      </div>
      <SparkBars
        values={kpi.series}
        height={28}
        className={styles.kpiSpark}
        ariaLabel={`${meta.label} per day: ${kpi.series.join(', ')}`}
      />
    </>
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
