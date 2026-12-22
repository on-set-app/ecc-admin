'use client';

import Link from 'next/link';

import { CountUp } from '@/components/motion';
import { ROUTES } from '@/lib/routes';

import styles from './CommandCenter.module.css';

/**
 * UX phase B8: open support requests, beside the four queues. A plain count
 * from the same /metrics/queues read: a support request is not a queue (no
 * SLA, no priority), so it gets no card of its own.
 */
export function SupportCount({ open }: { open: number }) {
  return (
    <article className={styles.supportStrip} aria-labelledby="support-count">
      <h2 id="support-count" className={`${styles.queueSlate} slate-caps`}>
        Support
      </h2>
      <p className={styles.supportCountRow}>
        <CountUp value={open} className={styles.supportCount} />
        <span className={styles.queueCountUnit}>open {open === 1 ? 'request' : 'requests'}</span>
      </p>
      <Link
        href={ROUTES.SUPPORT_REQUESTS}
        className={styles.reviewLink}
        aria-label="Review the support requests"
      >
        Review <span aria-hidden="true">→</span>
      </Link>
    </article>
  );
}
