'use client';

import { Segmented } from 'antd';

import { parseRange, RANGE_LABELS, RANGE_PARAM } from '@/lib/metricsFormat';
import { MetricsRangeValues, type MetricsRange } from '@/shared';

import styles from './Panel.module.css';
import { useSearchParamState } from './urlState';

/** The `?range=` URL state. Needs a Suspense boundary. */
export function useMetricsRange(): [MetricsRange, (next: MetricsRange) => void] {
  return useSearchParamState(RANGE_PARAM, parseRange);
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
