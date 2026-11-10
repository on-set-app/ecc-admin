'use client';

import { motion } from 'motion/react';

import { EmptyState } from '@/components/metrics/States';
import { EASE_OUT, useReducedMotion } from '@/components/motion';
import { formatDuration, formatHourTick } from '@/lib/duration';
import { formatPct } from '@/lib/metricsFormat';
import { QUEUE_META, QUEUE_ORDER } from '@/lib/queues';
import type { MetricsRange, TeamDecisionSpeed } from '@/shared';

import styles from './Team.module.css';
import { slaFor, speedDomainMax, speedScale, speedTicks } from './teamHelpers';

const GROW_SECONDS = 0.6;
const ROW_STAGGER_SECONDS = 0.08;

interface SpeedDumbbellsProps {
  speed: readonly TeamDecisionSpeed[];
  range: MetricsRange;
}

/**
 * Median → p90 decision time per queue against that queue's SLA. Renders
 * whatever rows the API returns (projects joins once submittedAt exists).
 */
export function SpeedDumbbells({ speed, range }: SpeedDumbbellsProps) {
  const reduced = useReducedMotion();
  const rows = QUEUE_ORDER.flatMap((key) => speed.filter((s) => s.queue === key));

  if (rows.length === 0) return <EmptyState>No decision timings for this range yet.</EmptyState>;

  const domainMax = speedDomainMax(rows);
  const scale = speedScale(domainMax);
  const ticks = speedTicks(domainMax);

  return (
    <div className={styles.speed}>
      <ol className={styles.speedList} key={range}>
        {rows.map((row, i) => {
          const sla = slaFor(row);
          const hasTimes = row.medianHours !== null && row.p90Hours !== null;
          const median = scale(row.medianHours ?? 0);
          const p90 = scale(row.p90Hours ?? 0);
          const late = (row.p90Hours ?? 0) > sla;
          const label = QUEUE_META[row.queue].label;
          return (
            <li key={row.queue} className={styles.speedRow}>
              <div className={styles.speedName}>
                <span className={styles.speedLabel}>{label}</span>
                <span className={`${styles.speedDecided} slate-caps`}>{row.decided} decided</span>
              </div>

              <div
                className={styles.speedTrack}
                role="img"
                aria-label={
                  hasTimes
                    ? `${label}: median ${formatDuration(row.medianHours)}, 90th percentile ${formatDuration(
                        row.p90Hours,
                      )}, SLA ${sla} hours`
                    : `${label}: no decisions in range`
                }
              >
                <span className={styles.slaMarker} style={{ left: `${scale(sla)}%` }}>
                  <span className={`${styles.slaLabel} slate-caps`}>SLA {formatHourTick(sla)}</span>
                </span>
                {hasTimes ? (
                  <>
                    <motion.span
                      className={styles.speedBar}
                      data-late={late}
                      style={{ left: `${median}%`, width: `${Math.max(0, p90 - median)}%` }}
                      initial={reduced ? false : { scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{
                        duration: reduced ? 0 : GROW_SECONDS,
                        ease: EASE_OUT,
                        delay: reduced ? 0 : 0.15 + i * ROW_STAGGER_SECONDS,
                      }}
                    />
                    <motion.span
                      className={styles.dotMedian}
                      style={{ left: `${median}%` }}
                      initial={reduced ? false : { opacity: 0, scale: 0.4 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.3, delay: reduced ? 0 : i * ROW_STAGGER_SECONDS }}
                      title={`Median ${formatDuration(row.medianHours)}`}
                    />
                    <motion.span
                      className={styles.dotP90}
                      data-late={late}
                      style={{ left: `${p90}%` }}
                      initial={reduced ? false : { opacity: 0, scale: 0.4 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{
                        duration: 0.3,
                        delay: reduced ? 0 : 0.15 + GROW_SECONDS * 0.8 + i * ROW_STAGGER_SECONDS,
                      }}
                      title={`90th percentile ${formatDuration(row.p90Hours)}`}
                    />
                  </>
                ) : (
                  <span className={`${styles.speedNone} slate-caps`}>No decisions</span>
                )}
              </div>

              <div className={styles.speedStats}>
                <span className={styles.speedPct} data-tone={tone(row.withinSlaPct)}>
                  {formatPct(row.withinSlaPct)}
                </span>
                <span className={`${styles.speedPctCaption} slate-caps`}>within SLA</span>
                {hasTimes && (
                  <span className={`${styles.speedTimes} slate-caps`}>
                    {formatDuration(row.medianHours)} · {formatDuration(row.p90Hours)}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <div className={styles.speedAxis} aria-hidden="true">
        <span />
        <span className={styles.speedAxisTrack}>
          {ticks.map((t) => (
            <span key={t} className="slate-caps" style={{ left: `${scale(t)}%` }}>
              {formatHourTick(t)}
            </span>
          ))}
        </span>
        <span className={`${styles.speedLegend} slate-caps`}>
          <span className={styles.legendMedian} /> median
          <span className={styles.legendP90} /> p90
        </span>
      </div>
    </div>
  );
}

const WITHIN_SLA_GOOD = 90;

/** Green only for a genuinely good result; never red (it is not an alert). */
function tone(pct: number | null): 'good' | 'neutral' {
  return pct !== null && pct >= WITHIN_SLA_GOOD ? 'good' : 'neutral';
}
