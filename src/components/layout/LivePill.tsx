'use client';

import { motion } from 'motion/react';

import { useLivePulse } from '@/api/metrics';
import { useReducedMotion } from '@/components/motion';
import { formatCairoTime } from '@/lib/time';

import styles from './AppShell.module.css';

/**
 * "● LIVE · 08:42" — the dot pulses once per successful poll (it is keyed by
 * the update time, so a new poll remounts the ring). A failed poll keeps the
 * last good time and reads STALE.
 */
export function LivePill() {
  const { updatedAt, stale } = useLivePulse();
  const reduced = useReducedMotion();
  const time = updatedAt ? formatCairoTime(updatedAt) : '--:--';
  const state = stale ? 'Stale' : updatedAt ? 'Live' : 'Connecting';

  return (
    <span
      className={`${styles.livePill} slate-caps`}
      data-state={state.toLowerCase()}
      role="status"
      aria-label={updatedAt ? `${state}, updated ${time} Cairo time` : state}
      title="Queues and activity refresh every 30 seconds (Cairo time)"
    >
      <span className={styles.liveDot} aria-hidden="true">
        {!reduced && updatedAt && !stale && (
          <motion.span
            key={updatedAt}
            className={styles.liveRing}
            initial={{ scale: 1, opacity: 0.55 }}
            animate={{ scale: 3.2, opacity: 0 }}
            transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
          />
        )}
      </span>
      <span aria-hidden="true">{state}</span>
      <span aria-hidden="true" className={styles.liveSep}>
        ·
      </span>
      <span aria-hidden="true">{time}</span>
    </span>
  );
}
