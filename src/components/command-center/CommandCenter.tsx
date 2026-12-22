'use client';

import { useQueuesQuery } from '@/api/metrics';
import { Stagger, StaggerItem } from '@/components/motion';
import { orderQueues, summarizeNeedsYou, type NeedsYouSummary } from '@/lib/queues';
import { formatCairoDaySlate } from '@/lib/time';
import { useNow } from '@/lib/useNow';
import { AdminQueueKeyValues } from '@/shared';

import { ActivityPanel } from './ActivityPanel';
import styles from './CommandCenter.module.css';
import { KpiStrip } from './KpiStrip';
import { QueueCard, QueueCardSkeleton } from './QueueCard';
import { SupportCount } from './SupportCount';
import { ErrorState } from '@/components/metrics/States';

/** One line that answers "what needs me right now?". */
export function needsYouLine(summary: NeedsYouSummary): string {
  if (summary.open === 0) return 'Every queue is clear.';
  const waiting = `${summary.open} ${summary.open === 1 ? 'item is' : 'items are'} waiting on you`;
  if (summary.overdue > 0) return `${waiting} — ${summary.overdue} overdue.`;
  if (summary.atRisk > 0) return `${waiting} — ${summary.atRisk} close to SLA.`;
  return `${waiting}, all within SLA.`;
}

export function CommandCenter() {
  const queues = useQueuesQuery();
  const summary = queues.data ? summarizeNeedsYou(queues.data.queues) : null;

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <TodaySlate />
        <h1 className={styles.title}>Command Center</h1>
        <p className={styles.lede} aria-live="polite">
          {summary ? needsYouLine(summary) : ' '}
        </p>
      </header>

      <section aria-label="Queues">
        {queues.isError && !queues.data ? (
          <ErrorState
            title="Couldn’t load the queues."
            onRetry={() => void queues.refetch()}
            retrying={queues.isFetching}
          />
        ) : !queues.data ? (
          <div className={styles.queueGrid} aria-busy="true">
            {AdminQueueKeyValues.map((key) => (
              <QueueCardSkeleton key={key} />
            ))}
          </div>
        ) : (
          <>
            <Stagger className={styles.queueGrid}>
              {orderQueues(queues.data.queues).map((queue, index) => (
                <StaggerItem key={queue.key} className={styles.queueCell}>
                  <QueueCard queue={queue} index={index} focus={summary?.focus === queue.key} />
                </StaggerItem>
              ))}
            </Stagger>
            {/* UX phase B8: absent from an API that predates the support inbox. */}
            {queues.data.openSupportRequests !== undefined && (
              <SupportCount open={queues.data.openSupportRequests} />
            )}
          </>
        )}
      </section>

      <div className={styles.lower}>
        <KpiStrip />
        <ActivityPanel />
      </div>
    </div>
  );
}

/** "TUE 10 NOV · CAIRO" — a leaf, so the 30 s clock only re-renders this line. */
function TodaySlate() {
  const now = useNow();
  return <p className={`${styles.introSlate} slate-caps`}>{formatCairoDaySlate(now)} · Cairo</p>;
}
