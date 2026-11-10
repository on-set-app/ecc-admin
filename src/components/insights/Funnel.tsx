'use client';

import { motion } from 'motion/react';

import { EASE_OUT, useReducedMotion } from '@/components/motion';
import { EmptyState } from '@/components/metrics/States';
import { conversionPct, formatHours, formatPct, formatRatio } from '@/lib/metricsFormat';
import { FunnelStepKeys, type FunnelStepKey, type MetricsFunnel } from '@/shared';

import styles from './Insights.module.css';

export const FUNNEL_STEP_LABELS: Record<FunnelStepKey, string> = {
  [FunnelStepKeys.ROLES_OPENED]: 'Roles opened',
  [FunnelStepKeys.APPLICATIONS]: 'Applications',
  [FunnelStepKeys.SHORTLISTED]: 'Shortlisted',
  [FunnelStepKeys.BOOKINGS_ISSUED]: 'Offers sent',
  [FunnelStepKeys.BOOKINGS_ACCEPTED]: 'Offers accepted',
  [FunnelStepKeys.BOOKINGS_COMPLETED]: 'Shoots completed',
};

const BAR_SECONDS = 0.55;
const BAR_STAGGER_SECONDS = 0.07;

export function Funnel({ funnel }: { funnel: MetricsFunnel }) {
  const reduced = useReducedMotion();
  const max = Math.max(0, ...funnel.steps.map((s) => s.value));
  const empty = max === 0;

  return (
    <div className={styles.funnelLayout}>
      <div className={styles.funnelBars}>
        {empty ? (
          <EmptyState>No roles, applications or bookings in this range yet.</EmptyState>
        ) : (
          <ol className={styles.funnelList} key={funnel.range}>
            {funnel.steps.map((step, i) => {
              const prev = i > 0 ? funnel.steps[i - 1] : null;
              const conversion = prev ? conversionPct(prev.value, step.value) : null;
              const share = max > 0 ? step.value / max : 0;
              return (
                <li key={step.key} className={styles.funnelStep}>
                  <div className={styles.funnelRow}>
                    <span className={styles.funnelLabel}>{FUNNEL_STEP_LABELS[step.key]}</span>
                    <span className={styles.funnelValue}>{step.value.toLocaleString('en-US')}</span>
                    <span className={styles.funnelTrack}>
                      <motion.span
                        className={styles.funnelBar}
                        data-last={i === funnel.steps.length - 1}
                        style={{ width: `${Math.max(share * 100, step.value > 0 ? 1.5 : 0)}%` }}
                        initial={reduced ? false : { scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{
                          duration: reduced ? 0 : BAR_SECONDS,
                          ease: EASE_OUT,
                          delay: reduced ? 0 : i * BAR_STAGGER_SECONDS,
                        }}
                      />
                    </span>
                  </div>
                  {prev && (
                    <span className={`${styles.funnelConversion} slate-caps`}>
                      {stepLink(prev.key, prev.value, step.value, conversion)}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </div>
      <HealthFacts health={funnel.health} />
    </div>
  );
}

/**
 * How a step relates to the one before. Roles → applications is a ratio
 * (many people apply to one role), every later step a conversion.
 */
export function stepLink(
  prevKey: FunnelStepKey,
  prevValue: number,
  value: number,
  conversion: number | null,
): string {
  if (prevKey === FunnelStepKeys.ROLES_OPENED) {
    return prevValue > 0 ? `${formatRatio(value / prevValue)} per role opened` : '—';
  }
  return `${formatPct(conversion)} of ${FUNNEL_STEP_LABELS[prevKey].toLowerCase()}`;
}

function HealthFacts({ health }: { health: MetricsFunnel['health'] }) {
  const facts = [
    {
      label: 'Applications per role',
      hint: 'How many people apply to each role opened',
      value: formatRatio(health.applicationsPerRole),
    },
    {
      label: 'Time to first application',
      hint: 'Median from a role opening',
      value: formatHours(health.medianHoursToFirstApplication),
    },
    {
      label: 'Offer accept rate',
      hint: 'Accepted of offers decided',
      value: formatPct(health.offerAcceptRatePct),
    },
    {
      label: 'Fill rate',
      hint: 'Closed roles that booked someone',
      value: formatPct(health.fillRatePct),
    },
  ];
  return (
    <dl className={styles.facts} aria-label="Marketplace health">
      {facts.map((f) => (
        <div key={f.label} className={styles.fact}>
          <dt>
            <span className={styles.factLabel}>{f.label}</span>
            <span className={styles.factHint}>{f.hint}</span>
          </dt>
          <dd className={styles.factValue}>{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}
