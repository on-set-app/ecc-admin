'use client';

import { motion } from 'motion/react';
import { useState } from 'react';

import { useActivityQuery } from '@/api/metrics';
import { ActivityRow } from '@/components/activity/ActivityRow';
import { useChartTheme } from '@/components/charts';
import { EASE_OUT, ENTRANCE_SECONDS, RISE_PX, STAGGER_SECONDS } from '@/components/motion';
import { newActivityIds } from '@/lib/activity';
import { useNow } from '@/lib/useNow';
import type { ActivityItem } from '@/shared';

import styles from './CommandCenter.module.css';
import { ErrorState, SkeletonBar } from '@/components/metrics/States';

const VISIBLE_ITEMS = 8;
const WASH_SECONDS = 1.8;
const SKELETON_ROWS = 6;

export function ActivityPanel() {
  const activity = useActivityQuery();

  return (
    <section className={styles.panel} aria-labelledby="activity-heading">
      <header className={styles.panelHead}>
        <h2 id="activity-heading" className={styles.panelTitle}>
          Live activity
        </h2>
        <span className={`${styles.panelSlate} slate-caps`}>Every 30 s</span>
      </header>

      {activity.isError && !activity.data ? (
        <ErrorState
          inset
          title="Couldn’t load the activity feed."
          onRetry={() => void activity.refetch()}
          retrying={activity.isFetching}
        />
      ) : !activity.data ? (
        <ul className={styles.feed} aria-busy="true">
          {Array.from({ length: SKELETON_ROWS }, (_, i) => (
            <li key={i} className={styles.feedSkeleton}>
              <SkeletonBar width={28} height={28} />
              <SkeletonBar width={`${55 + ((i * 17) % 35)}%`} />
            </li>
          ))}
        </ul>
      ) : activity.data.items.length === 0 ? (
        <p className={styles.feedEmpty}>
          No activity yet. Sign-ups, submissions and decisions land here.
        </p>
      ) : (
        <FeedList items={activity.data.items.slice(0, VISIBLE_ITEMS)} />
      )}
    </section>
  );
}

/**
 * Mounted on the first successful load, so the ids it sees at mount are the
 * "initial" batch: those stagger in once. Anything that arrives on a later
 * poll slides in at the top with a short accent wash.
 */
function FeedList({ items }: { items: ActivityItem[] }) {
  const [initialIds] = useState(() => new Set(items.map((i) => i.id)));
  const fresh = newActivityIds(initialIds, items);
  const theme = useChartTheme();
  const now = useNow();

  return (
    <ul className={styles.feed}>
      {items.map((item, index) => {
        const isFresh = fresh.has(item.id);
        return (
          <motion.li
            key={item.id}
            layout="position"
            className={styles.feedItem}
            initial={
              isFresh
                ? { opacity: 0, y: -RISE_PX * 1.5, backgroundColor: theme.accentSoft }
                : { opacity: 0, y: RISE_PX }
            }
            animate={{ opacity: 1, y: 0, backgroundColor: `${theme.surface}00` }}
            transition={{
              duration: ENTRANCE_SECONDS,
              ease: EASE_OUT,
              delay: isFresh ? 0 : index * STAGGER_SECONDS,
              backgroundColor: { duration: isFresh ? WASH_SECONDS : 0, ease: 'easeOut' },
            }}
          >
            <ActivityRow item={item} now={now} />
          </motion.li>
        );
      })}
    </ul>
  );
}
