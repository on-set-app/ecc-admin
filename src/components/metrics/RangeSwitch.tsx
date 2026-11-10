'use client';

import { Segmented } from 'antd';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

import { parseRange, RANGE_LABELS, RANGE_PARAM } from '@/lib/metricsFormat';
import { MetricsRangeValues, type MetricsRange } from '@/shared';

import styles from './Panel.module.css';

/** The `?range=` URL state (shareable, survives refresh). Needs a Suspense boundary. */
export function useMetricsRange(): [MetricsRange, (next: MetricsRange) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const range = parseRange(params.get(RANGE_PARAM));
  const setRange = useCallback(
    (next: MetricsRange) => {
      const query = new URLSearchParams(params.toString());
      query.set(RANGE_PARAM, next);
      router.replace(`${pathname}?${query.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );
  return [range, setRange];
}

const OPTIONS = MetricsRangeValues.map((value) => ({ value, label: RANGE_LABELS[value] }));

interface RangeSwitchProps {
  value: MetricsRange;
  onChange: (next: MetricsRange) => void;
}

export function RangeSwitch({ value, onChange }: RangeSwitchProps) {
  return (
    <Segmented<MetricsRange>
      shape="round"
      aria-label="Date range"
      className={styles.rangeSwitch}
      value={value}
      onChange={onChange}
      options={OPTIONS}
    />
  );
}
