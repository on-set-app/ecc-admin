'use client';

import { EmptyState } from '@/components/metrics/States';
import { formatAge } from '@/lib/time';
import { useNow } from '@/lib/useNow';
import type { TeamOperator } from '@/shared';

import styles from './Team.module.css';

const ID_PREVIEW = 8;

export function OperatorsTable({ operators }: { operators: readonly TeamOperator[] }) {
  const now = useNow();
  if (operators.length === 0) {
    return <EmptyState>No operator decisions in this range.</EmptyState>;
  }
  const rows = [...operators].sort(
    (a, b) =>
      b.decisions - a.decisions || (b.lastActiveAt ?? '').localeCompare(a.lastActiveAt ?? ''),
  );
  return (
    <div className={styles.tableScroll}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Operator</th>
            <th scope="col" className={styles.num}>
              Decisions
            </th>
            <th scope="col" className={styles.num}>
              Approved
            </th>
            <th scope="col" className={styles.num}>
              Rejected
            </th>
            <th scope="col" className={styles.num}>
              Last active
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((op) => (
            <tr key={op.userId}>
              <th scope="row">
                <span className={styles.operator}>
                  <span className={styles.avatar} aria-hidden="true">
                    {(op.email ?? '?').charAt(0).toUpperCase()}
                  </span>
                  <span className={styles.operatorName}>
                    {op.email ?? (
                      <span className="slate-caps">{op.userId.slice(0, ID_PREVIEW)}</span>
                    )}
                  </span>
                </span>
              </th>
              <td className={`${styles.num} ${styles.big}`}>{op.decisions}</td>
              <td className={styles.num}>{op.approvals}</td>
              <td className={styles.num}>{op.rejections}</td>
              <td className={`${styles.num} slate-caps ${styles.muted}`}>
                {op.lastActiveAt ? (
                  <time dateTime={op.lastActiveAt}>{formatAge(op.lastActiveAt, now)} ago</time>
                ) : (
                  '—'
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
