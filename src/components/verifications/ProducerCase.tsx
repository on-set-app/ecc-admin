import { Space, Tag, Typography } from 'antd';
import { format } from 'date-fns';

import { CALENDAR_DATE_FMT } from '@/lib/dates';
import { enumLabel } from '@/lib/labels';
import type { ProducerEntityType, ProducerVerificationSummary } from '@/shared';

import {
  missingRequirementLabels,
  PRODUCER_STATE_COLORS,
  producerStateText,
} from './producerCaseFormat';

const day = (iso: string) => format(new Date(iso), CALENDAR_DATE_FMT);

interface ProducerCaseProps {
  entityType: ProducerEntityType | null;
  /** Null when the API could not compute it (talent rows never get here). */
  summary: ProducerVerificationSummary | null;
}

/** Compact: entity type and the whole case's state, for a queue cell. */
export function ProducerCaseTags({ entityType, summary }: ProducerCaseProps) {
  return (
    <Space size={4} wrap data-testid="producer-case-tags">
      {entityType && <Tag>{enumLabel(entityType)}</Tag>}
      {summary && (
        <Tag color={PRODUCER_STATE_COLORS[summary.state]}>{producerStateText(summary.state)}</Tag>
      )}
    </Space>
  );
}

/**
 * The producer's business verification as the API judges it: state, the
 * approval's dates, and what is still missing (during the renewal window an
 * APPROVED case lists what the next cycle still needs).
 */
export function ProducerCaseSummary({ entityType, summary }: ProducerCaseProps) {
  if (!summary) {
    return <Typography.Text type="secondary">Not available</Typography.Text>;
  }
  const missing = missingRequirementLabels(summary.missingKinds, entityType);
  const ended = summary.state === 'EXPIRED';
  return (
    <Space orientation="vertical" size={2} data-testid="producer-case-summary">
      <Tag color={PRODUCER_STATE_COLORS[summary.state]}>{enumLabel(summary.state)}</Tag>
      {summary.approvedAt && (
        <Typography.Text type="secondary" className="text-xs">
          Approved {day(summary.approvedAt)}
          {summary.expiresAt && ` · ${ended ? 'expired' : 'expires'} ${day(summary.expiresAt)}`}
        </Typography.Text>
      )}
      {missing.length > 0 && (
        <Typography.Text type="secondary" className="text-xs">
          {summary.state === 'APPROVED' ? 'Renewal still needs' : 'Still needs'}:{' '}
          {missing.join(' · ')}
        </Typography.Text>
      )}
    </Space>
  );
}
