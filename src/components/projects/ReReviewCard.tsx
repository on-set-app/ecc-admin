import { Card, Table, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { ReactNode } from 'react';

import { formatDateTime } from '@/lib/dates';
import { legacyTypeLabel, projectTypeLabel } from '@/lib/projectTypes';
import {
  ProjectTypeValues,
  type AdminProjectReReview,
  type ProjectReviewChange,
  type ProjectType,
} from '@/shared';
import type { ProjectTypeTaxonomyView } from '@/shared/taxonomy/project-types';

/** Diff fields the server names by their stored column. */
const REVIEW_FIELDS = {
  TYPE_KEY: 'typeKey',
  LEGACY_TYPE: 'type',
} as const;

const FIELD_LABELS: Readonly<Record<string, string>> = {
  [REVIEW_FIELDS.TYPE_KEY]: 'Type',
  // Round 4 set 3: the key's legacyType, listed only when the key moved.
  [REVIEW_FIELDS.LEGACY_TYPE]: 'Legacy type (older apps)',
};

const isLegacyType = (value: string): value is ProjectType =>
  (ProjectTypeValues as readonly string[]).includes(value);

/** A stored value as the reviewer reads it: type keys and legacy types by label. */
function readable(
  field: string,
  value: string,
  projectTypes: ProjectTypeTaxonomyView | undefined,
): ReactNode {
  const label =
    field === REVIEW_FIELDS.TYPE_KEY
      ? projectTypeLabel(projectTypes, value)
      : field === REVIEW_FIELDS.LEGACY_TYPE && isLegacyType(value)
        ? legacyTypeLabel(value)
        : null;
  if (label === null) return value;
  return (
    <>
      {label} <code className="text-xs">{value}</code>
    </>
  );
}

function columns(
  projectTypes: ProjectTypeTaxonomyView | undefined,
): ColumnsType<ProjectReviewChange> {
  const cell = (change: ProjectReviewChange, side: 'before' | 'after') => {
    const value = change[side];
    return value === null ? '—' : readable(change.field, value, projectTypes);
  };
  return [
    {
      title: 'Field',
      dataIndex: 'field',
      key: 'field',
      width: 220,
      render: (field: string) => FIELD_LABELS[field] ?? field,
    },
    {
      title: 'Approved',
      key: 'before',
      render: (_, change) => (
        <Typography.Text delete data-testid="review-before">
          {cell(change, 'before')}
        </Typography.Text>
      ),
    },
    {
      title: 'Now',
      key: 'after',
      render: (_, change) => (
        <Typography.Text mark data-testid="review-after">
          {cell(change, 'after')}
        </Typography.Text>
      ),
    },
  ];
}

interface ReReviewCardProps {
  review: AdminProjectReReview;
  /** Labels a project type change; keys show humanized while it loads. */
  projectTypes: ProjectTypeTaxonomyView | undefined;
}

/**
 * QA 2026-11-02: a live project that an edit sent back to review shows what
 * changed since the reviewer last approved it, so re-review is a diff, not a
 * re-read of the whole listing.
 */
export function ReReviewCard({ review, projectTypes }: ReReviewCardProps) {
  return (
    <Card
      size="small"
      data-testid="rereview-card"
      title={`Edited since approval${
        review.lastApprovedAt ? ` on ${formatDateTime(review.lastApprovedAt)}` : ''
      }`}
    >
      {review.changes.length === 0 ? (
        <Typography.Text type="secondary">
          Back in review, but no reviewed field differs from the approved version.
        </Typography.Text>
      ) : (
        <Table<ProjectReviewChange>
          rowKey="field"
          size="small"
          pagination={false}
          columns={columns(projectTypes)}
          dataSource={review.changes}
          scroll={{ x: 'max-content' }}
        />
      )}
    </Card>
  );
}
