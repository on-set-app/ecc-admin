'use client';

import { Alert, Descriptions, Space, Typography } from 'antd';

import { VisibilityControls } from '@/components/moderation/VisibilityControls';
import { enumLabel } from '@/lib/labels';
import { isTerminalReportStatus } from '@/lib/reportErrors';
import type { AdminReportView, HideableSubjectType } from '@/shared';

import { ReportFacts } from './ReportFacts';

const HIDEABLE: readonly string[] = ['PROJECT', 'TALENT_PROFILE', 'PRODUCER_PROFILE'];

/** The report drawer's body: its state, the reported content, and the report itself. */
export function ReportDetails({ report }: { report: AdminReportView }) {
  const { subject } = report;
  return (
    <Space orientation="vertical" size="middle" className="w-full">
      {isTerminalReportStatus(report.status) && (
        <Alert
          type={report.status === 'RESOLVED' ? 'success' : 'info'}
          showIcon
          title={`This report is ${enumLabel(report.status).toLowerCase()} — the decision is final.`}
        />
      )}
      {subject && !subject.exists && (
        <Alert type="warning" showIcon title="The reported subject no longer exists." />
      )}
      {subject?.hiddenAt && report.subjectId && HIDEABLE.includes(report.subjectType) && (
        <VisibilityControls
          subjectType={report.subjectType as HideableSubjectType}
          subjectId={report.subjectId}
          subjectLabel="this subject"
          hidden={{ hiddenAt: subject.hiddenAt, hiddenReason: null, hiddenBy: null }}
        />
      )}
      {subject && (
        <Descriptions size="small" column={1} title="Reported content">
          <Descriptions.Item label="Subject">
            {subject.title ?? enumLabel(report.subjectType)}
          </Descriptions.Item>
          <Descriptions.Item label="Preview">
            <Typography.Paragraph
              style={{ whiteSpace: 'pre-wrap' }}
              className="!mb-0"
              data-testid="subject-preview"
            >
              {subject.excerpt ?? '—'}
            </Typography.Paragraph>
          </Descriptions.Item>
        </Descriptions>
      )}
      <ReportFacts report={report} />
    </Space>
  );
}
