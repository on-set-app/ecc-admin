'use client';

import { motion } from 'motion/react';

import { EASE_OUT, useReducedMotion } from '@/components/motion';
import { EmptyState } from '@/components/metrics/States';
import { formatDuration } from '@/lib/duration';
import { conversionPct, formatPct, formatRatio } from '@/lib/metricsFormat';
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
              const note = funnelStepNote(step.key, funnel.steps);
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
                  {note && <span className={`${styles.funnelConversion} slate-caps`}>{note}</span>}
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
 * What each step is measured against. Offers can be sent without a
 * shortlist, so offers compare with applications (else "111% of
 * shortlisted"); every other step chains to the one before it.
 */
export const FUNNEL_STEP_BASE: Partial<Record<FunnelStepKey, FunnelStepKey>> = {
  [FunnelStepKeys.APPLICATIONS]: FunnelStepKeys.ROLES_OPENED,
  [FunnelStepKeys.SHORTLISTED]: FunnelStepKeys.APPLICATIONS,
  [FunnelStepKeys.BOOKINGS_ISSUED]: FunnelStepKeys.APPLICATIONS,
  [FunnelStepKeys.BOOKINGS_ACCEPTED]: FunnelStepKeys.BOOKINGS_ISSUED,
  [FunnelStepKeys.BOOKINGS_COMPLETED]: FunnelStepKeys.BOOKINGS_ACCEPTED,
};

const MAX_SHARE_PCT = 100;

/**
 * The line under a step: "1.3 per role opened" for applications, a
 * conversion ("56% of applications") for later steps, and never a share
 * above 100% — that reads "×1.1 vs offers sent" instead.
 */
export function funnelStepNote(
  key: FunnelStepKey,
  steps: readonly { key: FunnelStepKey; value: number }[],
): string | null {
  const baseKey = FUNNEL_STEP_BASE[key];
  if (!baseKey) return null;
  const value = steps.find((s) => s.key === key)?.value ?? 0;
  const base = steps.find((s) => s.key === baseKey)?.value ?? 0;
  const baseLabel = FUNNEL_STEP_LABELS[baseKey].toLowerCase();
  if (baseKey === FunnelStepKeys.ROLES_OPENED) {
    return base > 0 ? `${formatRatio(value / base)} per role opened` : null;
  }
  const pct = conversionPct(base, value);
  if (pct === null) return null;
  if (pct > MAX_SHARE_PCT) return `×${formatRatio(value / base)} vs ${baseLabel}`;
  return `${formatPct(pct)} of ${baseLabel}`;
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
      value: formatDuration(health.medianHoursToFirstApplication),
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
