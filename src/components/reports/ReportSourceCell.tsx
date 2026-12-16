import { Space, Tag, Typography } from 'antd';

import { blockReasonText, hasBlockDetails, reportSourceLabel } from '@/lib/blocking';
import { ReportSources, type AdminReportView } from '@/shared';

/** Queue cell: where the report came from, and the reason of a block that filed or matched it. */
export function ReportSourceCell({ report }: { report: AdminReportView }) {
  const fromBlock = report.source === ReportSources.Block;
  return (
    <Space orientation="vertical" size={0}>
      <Tag color={fromBlock ? 'volcano' : 'default'}>{reportSourceLabel(report.source)}</Tag>
      {hasBlockDetails(report) && (
        <Typography.Text type="secondary" className="text-xs">
          {blockReasonText(report.blockReason)}
        </Typography.Text>
      )}
    </Space>
  );
}
