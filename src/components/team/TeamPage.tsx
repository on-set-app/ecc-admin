'use client';

import { useTeamQuery } from '@/api/metrics';
import { Panel, PageHeader } from '@/components/metrics/Panel';
import panelStyles from '@/components/metrics/Panel.module.css';
import { RangeSwitch, useMetricsRange } from '@/components/metrics/RangeSwitch';
import { ErrorState, SkeletonBar } from '@/components/metrics/States';
import { RANGE_PERIOD } from '@/lib/metricsFormat';

import { DecisionHeatmap } from './DecisionHeatmap';
import { OperatorsTable } from './OperatorsTable';
import { SpeedDumbbells } from './SpeedDumbbells';
import styles from './Team.module.css';

export function TeamPage() {
  const [range, setRange] = useMetricsRange();
  const team = useTeamQuery(range);
  const period = RANGE_PERIOD[range];
  const busy = team.isPlaceholderData;

  const error = team.isError && !team.data && (
    <ErrorState
      inset
      title="Couldn’t load the team numbers."
      onRetry={() => void team.refetch()}
      retrying={team.isFetching}
    />
  );
  const loading = (rows: number) => (
    <div className={styles.loading} aria-busy="true">
      {Array.from({ length: rows }, (_, i) => (
        <SkeletonBar key={i} width={`${90 - i * 9}%`} height={18} />
      ))}
    </div>
  );

  return (
    <div className={panelStyles.page}>
      <PageHeader
        slate="Operators · Cairo time"
        title="Team"
        lede="How fast the team decides against SLA, who is deciding, and when."
        actions={<RangeSwitch value={range} onChange={setRange} />}
      />

      <div className={styles.topRow}>
        <Panel
          id="team-speed"
          title="Decision speed"
          slate={`Last ${period} · median → p90`}
          busy={busy}
        >
          {error ||
            (team.data ? (
              <SpeedDumbbells speed={team.data.speed} range={team.data.range} />
            ) : (
              loading(4)
            ))}
        </Panel>

        <Panel id="team-operators" title="Operators" slate={`Last ${period}`} busy={busy}>
          {error || (team.data ? <OperatorsTable operators={team.data.operators} /> : loading(3))}
        </Panel>
      </div>

      <Panel
        id="team-heatmap"
        title="When decisions happen"
        slate={`Last ${period} · Cairo time`}
        busy={busy}
      >
        {error ||
          (team.data ? (
            <DecisionHeatmap heatmap={team.data.heatmap} range={team.data.range} />
          ) : (
            loading(7)
          ))}
      </Panel>
    </div>
  );
}
