import { Card, Table, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';

import { formatDateTime } from '@/lib/dates';
import type { AdminProjectReReview, ProjectReviewChange } from '@/shared';

const columns: ColumnsType<ProjectReviewChange> = [
  { title: 'Field', dataIndex: 'field', key: 'field', width: 220 },
  {
    title: 'Approved',
    dataIndex: 'before',
    key: 'before',
    render: (v: string | null) => <Typography.Text delete>{v ?? '—'}</Typography.Text>,
  },
  {
    title: 'Now',
    dataIndex: 'after',
    key: 'after',
    render: (v: string | null) => <Typography.Text mark>{v ?? '—'}</Typography.Text>,
  },
];

/**
 * QA 2026-11-02: a live project that an edit sent back to review shows what
 * changed since the reviewer last approved it, so re-review is a diff, not a
 * re-read of the whole listing.
 */
export function ReReviewCard({ review }: { review: AdminProjectReReview }) {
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
          columns={columns}
          dataSource={review.changes}
          scroll={{ x: 'max-content' }}
        />
      )}
    </Card>
  );
}
