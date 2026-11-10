'use client';

import { Button } from 'antd';
import type { CSSProperties } from 'react';

import styles from './CommandCenter.module.css';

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
}

export function ErrorState({ title, onRetry, retrying = false }: ErrorStateProps) {
  return (
    <div className={styles.errorState} role="alert">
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
