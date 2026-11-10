'use client';

import { Button } from 'antd';
import type { CSSProperties, ReactNode } from 'react';

import styles from './States.module.css';

/** A placeholder bar. Fades in after --duration-skeleton-delay so fast loads never flash it. */
export function SkeletonBar({
  width = '100%',
  height = 12,
  style,
}: {
  width?: number | string;
  height?: number;
  style?: CSSProperties;
}) {
  return (
    <span className={styles.skeleton} style={{ width, height, ...style }} aria-hidden="true" />
  );
}

interface ErrorStateProps {
  title: string;
  onRetry: () => void;
  retrying?: boolean;
  /** Inside a panel: flush, with a top hairline instead of its own card. */
  inset?: boolean;
}

export function ErrorState({ title, onRetry, retrying = false, inset = false }: ErrorStateProps) {
  return (
    <div className={styles.errorState} data-inset={inset} role="alert">
      <div>
        <p className={styles.errorTitle}>{title}</p>
        <p className={styles.errorDetail}>
          The numbers will come back on the next refresh. You can also try now.
        </p>
      </div>
      <Button onClick={onRetry} loading={retrying}>
        Retry
      </Button>
    </div>
  );
}

/** A quiet sentence for "no data in this range". */
export function EmptyState({ children }: { children: ReactNode }) {
  return <p className={styles.empty}>{children}</p>;
}
