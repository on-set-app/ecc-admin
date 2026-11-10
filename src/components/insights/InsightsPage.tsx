'use client';

import { useFunnelQuery, useGeoQuery, useOverviewQuery } from '@/api/metrics';
import { Panel, PageHeader } from '@/components/metrics/Panel';
import panelStyles from '@/components/metrics/Panel.module.css';
import { RangeSwitch, useMetricsRange } from '@/components/metrics/RangeSwitch';
import { useSearchParamState } from '@/components/metrics/urlState';
import { EmptyState, ErrorState, SkeletonBar } from '@/components/metrics/States';
import { RANGE_PERIOD } from '@/lib/metricsFormat';
import { KpiKeys, type MetricsOverview } from '@/shared';

import { Funnel } from './Funnel';
import { MAP_PARAM, parseGeoMetric } from './geoMetric';
import { HexMap } from './HexMap';
import styles from './Insights.module.css';
import { KpiTiles } from './KpiTiles';
import { SERIES_LABELS, TrendChart } from './TrendChart';

export function InsightsPage() {
  const [range, setRange] = useMetricsRange();
  const overview = useOverviewQuery(range);
  const funnel = useFunnelQuery(range);
  const geo = useGeoQuery();
  const [mapMetric, setMapMetric] = useSearchParamState(MAP_PARAM, parseGeoMetric);
  const period = RANGE_PERIOD[range];

  return (
    <div className={panelStyles.page}>
      <PageHeader
        slate="Founders · Cairo calendar"
        title="Insights"
        lede="Growth, marketplace liquidity and where supply and demand sit."
        actions={<RangeSwitch value={range} onChange={setRange} />}
      />

      <Panel
        id="insights-kpis"
        title="Key numbers"
        slate={`Last ${period} vs the ${period} before`}
        busy={overview.isPlaceholderData}
      >
        {overview.isError && !overview.data ? (
          <ErrorState
            inset
            title="Couldn’t load the key numbers."
            onRetry={() => void overview.refetch()}
            retrying={overview.isFetching}
          />
        ) : (
          <KpiTiles overview={overview.data} />
        )}
      </Panel>

      <Panel
        id="insights-trend"
        title="Applications vs bookings accepted"
        slate={<TrendLegend />}
        busy={overview.isPlaceholderData}
      >
        <TrendBody
          overview={overview.data}
          isError={overview.isError}
          onRetry={() => void overview.refetch()}
          retrying={overview.isFetching}
        />
      </Panel>

      <div className={panelStyles.row2}>
        <Panel
          id="insights-funnel"
          title="Marketplace funnel"
          slate={`Last ${period}`}
          busy={funnel.isPlaceholderData}
        >
          {funnel.isError && !funnel.data ? (
            <ErrorState
              inset
              title="Couldn’t load the funnel."
              onRetry={() => void funnel.refetch()}
              retrying={funnel.isFetching}
            />
          ) : funnel.data ? (
            <Funnel funnel={funnel.data} />
          ) : (
            <div className={styles.loadingBlock} aria-busy="true">
              {Array.from({ length: 6 }, (_, i) => (
                <SkeletonBar key={i} width={`${92 - i * 13}%`} height={14} />
              ))}
            </div>
          )}
        </Panel>

        <Panel id="insights-geo" title="Where people are" slate="Now · all time">
          {geo.isError && !geo.data ? (
            <ErrorState
              inset
              title="Couldn’t load the map."
              onRetry={() => void geo.refetch()}
              retrying={geo.isFetching}
            />
          ) : geo.data ? (
            <HexMap geo={geo.data} metric={mapMetric} onMetricChange={setMapMetric} />
          ) : (
            <div className={styles.loadingBlock} aria-busy="true">
              <SkeletonBar width="100%" height={360} />
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

function TrendLegend() {
  return (
    <span className={styles.legendInline}>
      <span>
        <span className={styles.swatch} data-series="a" />
        {SERIES_LABELS.a}
      </span>
      <span>
        <span className={styles.swatch} data-series="b" />
        {SERIES_LABELS.b}
      </span>
    </span>
  );
}

interface TrendBodyProps {
  overview: MetricsOverview | undefined;
  isError: boolean;
  onRetry: () => void;
  retrying: boolean;
}

function TrendBody({ overview, isError, onRetry, retrying }: TrendBodyProps) {
  if (isError && !overview) {
    return (
      <ErrorState inset title="Couldn’t load the chart." onRetry={onRetry} retrying={retrying} />
    );
  }
  if (!overview) {
    return (
      <div className={styles.loadingBlock} aria-busy="true">
        <SkeletonBar width="100%" height={268} />
      </div>
    );
  }
  const series = (key: string) => overview.kpis.find((k) => k.key === key)?.series ?? [];
  const applications = series(KpiKeys.APPLICATIONS);
  const bookings = series(KpiKeys.BOOKINGS_ACCEPTED);
  if (![...applications, ...bookings].some((v) => v > 0)) {
    return <EmptyState>No applications or accepted bookings in this range yet.</EmptyState>;
  }
  return (
    <TrendChart
      bucket={overview.bucket}
      bucketStarts={overview.bucketStarts}
      applications={applications}
      bookings={bookings}
      drawKey={overview.range}
    />
  );
}
