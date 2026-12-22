import { Descriptions, Tag, Typography } from 'antd';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import {
  blockReasonText,
  hasBlockDetails,
  producerBlocksPath,
  reportSourceLabel,
} from '@/lib/blocking';
import { formatDateTime } from '@/lib/dates';
import { enumLabel } from '@/lib/labels';
import { userPath } from '@/lib/routes';
import type { AdminReportView, ReportSubjectType } from '@/shared';

import { PRIORITY_COLORS, STATUS_COLORS } from './reportLook';

const PRODUCER_PROFILE: ReportSubjectType = 'PRODUCER_PROFILE';

/** The report drawer's "Report" section: who filed it, why, where from, and its state. */
export function ReportFacts({ report }: { report: AdminReportView }) {
  const router = useRouter();
  const { reporter } = report;
  return (
    <Descriptions size="small" column={1} title="Report">
      <Descriptions.Item label="Reporter">
        {reporter ? (
          <Typography.Link onClick={() => router.push(userPath(reporter.userId))}>
            {reporter.displayName ?? reporter.userId}
          </Typography.Link>
        ) : (
          '—'
        )}
        {reporter && (
          <Typography.Text type="secondary">
            {' '}
            · {enumLabel(reporter.role)}
            {reporter.phone ? ` · ${reporter.phone}` : ''}
          </Typography.Text>
        )}
      </Descriptions.Item>
      <Descriptions.Item label="Priority">
        <Tag color={PRIORITY_COLORS[report.priority]}>{enumLabel(report.priority)}</Tag>
        {report.flagged && <Tag color="error">flagged</Tag>}
      </Descriptions.Item>
      <Descriptions.Item label="Status">
        <Tag color={STATUS_COLORS[report.status]}>{enumLabel(report.status)}</Tag>
      </Descriptions.Item>
      <Descriptions.Item label="Reason">{enumLabel(report.reason)}</Descriptions.Item>
      <Descriptions.Item label="Source">
        <span data-testid="report-source">{reportSourceLabel(report.source)}</span>
      </Descriptions.Item>
      {hasBlockDetails(report) && (
        <Descriptions.Item label="Block reason">
          <span data-testid="report-block-reason">{blockReasonText(report.blockReason)}</span>
          {report.subjectType === PRODUCER_PROFILE && report.subjectId && (
            <>
              {' · '}
              <Link href={producerBlocksPath(report.subjectId)}>Blocks of this producer</Link>
            </>
          )}
        </Descriptions.Item>
      )}
      <Descriptions.Item label="Reporter notes">
        <Typography.Paragraph style={{ whiteSpace: 'pre-wrap' }} className="!mb-0">
          {report.notes ?? '—'}
        </Typography.Paragraph>
      </Descriptions.Item>
      <Descriptions.Item label="Filed">{formatDateTime(report.createdAt)}</Descriptions.Item>
      {report.resolvedAt && (
        <Descriptions.Item label="Resolved">{formatDateTime(report.resolvedAt)}</Descriptions.Item>
      )}
      {report.resolutionNote && (
        <Descriptions.Item label="Resolution note">{report.resolutionNote}</Descriptions.Item>
      )}
      {report.subjectId && (
        <Descriptions.Item label="Subject id">
          <Typography.Text copyable className="text-xs">
            {report.subjectId}
          </Typography.Text>
        </Descriptions.Item>
      )}
    </Descriptions>
  );
}
