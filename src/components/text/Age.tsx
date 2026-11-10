'use client';

import { formatAge } from '@/lib/duration';
import { useNow } from '@/lib/useNow';

interface AgeProps {
  at: string;
  className?: string;
  suffix?: string;
  title?: string;
  'data-overdue'?: boolean;
}

/** "12 min" since `at`, ticking on the shared 30 s clock (only this leaf re-renders). */
export function Age({ at, className, suffix, title, ...rest }: AgeProps) {
  const now = useNow();
  return (
    <time className={className} dateTime={at} title={title} data-overdue={rest['data-overdue']}>
      {formatAge(at, now)}
      {suffix}
    </time>
  );
}
