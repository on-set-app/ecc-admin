'use client';

import { Select, Space } from 'antd';

import { REPORT_SOURCE_LABELS } from '@/lib/blocking';
import { enumOptions } from '@/lib/labels';
import { ALL_FILTER } from '@/lib/urlFilters';
import {
  ReportPriorityValues,
  ReportSourceValues,
  ReportStatusValues,
  type ReportPriority,
  type ReportSource,
  type ReportStatus,
} from '@/shared';

/** The queue's URL parameters for its filters. */
export const ReportQueueParams = {
  STATUS: 'status',
  PRIORITY: 'priority',
  SOURCE: 'source',
} as const;

type ParamChanges = Partial<Record<string, string | undefined>>;

interface ReportQueueFiltersProps {
  /** undefined: every status (the admin picked All). */
  status: ReportStatus | undefined;
  /** What the queue shows with no status in the URL. */
  defaultStatus: ReportStatus;
  priority: ReportPriority | undefined;
  source: ReportSource | undefined;
  onChange: (changes: ParamChanges) => void;
}

const SELECT_WIDTH = 150;

/** Status, priority and (round 4 set 3) source: where a report came from. */
export function ReportQueueFilters({
  status,
  defaultStatus,
  priority,
  source,
  onChange,
}: ReportQueueFiltersProps) {
  const { STATUS, PRIORITY, SOURCE } = ReportQueueParams;
  return (
    <Space wrap>
      <Select<string>
        aria-label="Status"
        value={status ?? ALL_FILTER}
        onChange={(v) => onChange({ [STATUS]: v === defaultStatus ? undefined : v })}
        style={{ width: SELECT_WIDTH }}
        options={[{ value: ALL_FILTER, label: 'All statuses' }, ...enumOptions(ReportStatusValues)]}
      />
      <Select<string>
        aria-label="Priority"
        value={priority ?? ALL_FILTER}
        onChange={(v) => onChange({ [PRIORITY]: v === ALL_FILTER ? undefined : v })}
        style={{ width: SELECT_WIDTH }}
        options={[
          { value: ALL_FILTER, label: 'All priorities' },
          ...enumOptions(ReportPriorityValues),
        ]}
      />
      <Select<string>
        aria-label="Source"
        value={source ?? ALL_FILTER}
        onChange={(v) => onChange({ [SOURCE]: v === ALL_FILTER ? undefined : v })}
        style={{ width: SELECT_WIDTH }}
        options={[
          { value: ALL_FILTER, label: 'All sources' },
          ...ReportSourceValues.map((value) => ({ value, label: REPORT_SOURCE_LABELS[value] })),
        ]}
      />
    </Space>
  );
}
