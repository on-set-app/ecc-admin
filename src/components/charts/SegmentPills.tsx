'use client';

import { motion } from 'motion/react';

import { EASE_OUT, useReducedMotion } from '@/components/motion';

import { buildSegments, SEGMENT_PILL_CAP, type SegmentCounts } from './segments';
import styles from './charts.module.css';

interface SegmentPillsProps extends SegmentCounts {
  cap?: number;
  className?: string;
}

const PILL_STAGGER_SECONDS = 0.03;

/** A row of pills, one per waiting item: tally = overdue, amber = at risk. */
export function SegmentPills({ cap = SEGMENT_PILL_CAP, className, ...counts }: SegmentPillsProps) {
  const reduced = useReducedMotion();
  const { tones, extra } = buildSegments(counts, cap);
  const label = `${counts.open} waiting: ${counts.overdue} overdue, ${counts.atRisk} at risk`;

  if (tones.length === 0) {
    return <div className={`${styles.pills} ${className ?? ''}`} role="img" aria-label={label} />;
  }

  return (
    <div className={`${styles.pills} ${className ?? ''}`} role="img" aria-label={label}>
      {tones.map((tone, i) => (
        <motion.span
          // Position is the identity: a pill changing tone recolours in place.
          key={i}
          className={styles.pill}
          data-tone={tone}
          initial={reduced ? false : { opacity: 0, scaleX: 0.4 }}
          animate={{ opacity: 1, scaleX: 1 }}
          transition={{ duration: 0.28, ease: EASE_OUT, delay: i * PILL_STAGGER_SECONDS }}
        />
      ))}
      {extra > 0 && <span className={`${styles.pillExtra} slate-caps`}>+{extra}</span>}
    </div>
  );
}
