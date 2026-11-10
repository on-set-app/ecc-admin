'use client';

import { RightOutlined } from '@ant-design/icons';
import Link from 'next/link';

import { SegmentPills } from '@/components/charts';
import { CountUp } from '@/components/motion';
import { QUEUE_META, queueStatusLine } from '@/lib/queues';
import { Age } from '@/components/text/Age';
import { Bidi } from '@/components/text/Bidi';
import { formatHourTick } from '@/lib/duration';
import { projectPath } from '@/lib/routes';
import { AdminQueueKeys, type AdminQueue, type AdminQueuePreview } from '@/shared';

import styles from './CommandCenter.module.css';
import { SkeletonBar } from '@/components/metrics/States';

interface QueueCardProps {
  queue: AdminQueue;
  index: number;
  /** The one queue that most needs the operator gets the amber action. */
  focus: boolean;
}

function previewHref(queue: AdminQueue, item: AdminQueuePreview): string {
  return queue.key === AdminQueueKeys.PROJECTS ? projectPath(item.id) : QUEUE_META[queue.key].route;
}

export function QueueCard({ queue, index, focus }: QueueCardProps) {
  const meta = QUEUE_META[queue.key];
  const headingId = `queue-${queue.key}`;
  const status = queueStatusLine(queue);

  return (
    <article className={styles.queueCard} data-focus={focus} aria-labelledby={headingId}>
      <header className={styles.queueHead}>
        <h2 id={headingId} className={`${styles.queueSlate} slate-caps`}>
          <span className={styles.queueIndex} aria-hidden="true">
            {String(index + 1).padStart(2, '0')}
          </span>
          {meta.slate}
        </h2>
        <span className={`${styles.queueSla} slate-caps`}>
          SLA {formatHourTick(queue.slaHours)}
        </span>
      </header>

      <div className={styles.queueCountRow}>
        <CountUp value={queue.open} className={styles.queueCount} />
        <span className={styles.queueCountUnit}>waiting</span>
        {queue.urgent > 0 && (
          <span className={`${styles.urgentBadge} slate-caps`}>{queue.urgent} urgent</span>
        )}
      </div>

      <p className={styles.queueStatus} data-overdue={queue.overdue > 0}>
        {status}
      </p>
      <SegmentPills
        open={queue.open}
        overdue={queue.overdue}
        atRisk={queue.atRisk}
        className={styles.queuePills}
      />

      {queue.oldest.length > 0 ? (
        <ul className={styles.insetList} aria-label={`Oldest in ${meta.label}`}>
          {queue.oldest.map((item) => (
            <li key={item.id}>
              <Link href={previewHref(queue, item)} className={styles.insetRow}>
                <span className={styles.insetText}>
                  <Bidi className={styles.insetTitle}>{item.label}</Bidi>
                  {item.detail && <Bidi className={styles.insetDetail}>{item.detail}</Bidi>}
                </span>
                <Age
                  at={item.since}
                  className={`${styles.age} slate-caps`}
                  data-overdue={item.overdue}
                  title={item.overdue ? 'Overdue' : 'Waiting'}
                />
                <RightOutlined className={styles.chevron} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.queueEmpty}>Nothing waiting. Nice.</p>
      )}

      <footer className={styles.queueFoot}>
        <Link
          href={meta.route}
          className={focus ? styles.reviewPrimary : styles.reviewLink}
          aria-label={`Review the ${meta.slate.toLowerCase()} queue`}
        >
          Review <span aria-hidden="true">→</span>
        </Link>
      </footer>
    </article>
  );
}

export function QueueCardSkeleton() {
  return (
    <div className={styles.queueCard} aria-hidden="true">
      <div className={styles.queueHead}>
        <SkeletonBar width={96} height={10} />
        <SkeletonBar width={48} height={10} />
      </div>
      <SkeletonBar width={72} height={40} style={{ marginTop: 18 }} />
      <SkeletonBar width="60%" height={12} style={{ marginTop: 14 }} />
      <SkeletonBar width="80%" height={8} style={{ marginTop: 12 }} />
      <div className={styles.skeletonList}>
        <SkeletonBar width="70%" />
        <SkeletonBar width="55%" />
        <SkeletonBar width="64%" />
      </div>
    </div>
  );
}
