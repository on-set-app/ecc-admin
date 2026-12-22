'use client';

import { Alert, Descriptions, Space, Typography } from 'antd';

import { VisibilityControls } from '@/components/moderation/VisibilityControls';
import { enumLabel } from '@/lib/labels';
import { isTerminalReportStatus } from '@/lib/reportErrors';
import { isGeneralReport } from '@/lib/reportSubject';
import type { AdminReportView, HideableSubjectType } from '@/shared';

import { ReportFacts } from './ReportFacts';

const HIDEABLE: readonly string[] = ['PROJECT', 'TALENT_PROFILE', 'PRODUCER_PROFILE'];

/**
 * What a general report (UX phase B8) is, in place of the reported content:
 * it names no profile, project or message, so the drawer has nothing to
 * preview, open or hide.
 */
const GENERAL_REPORT_COPY =
  'Not about a particular profile, project or message, so there is nothing to open, hide or warn. Dismiss it once handled; act on what it describes with the other admin tools.';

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
      {isGeneralReport(report) && (
        <Alert
          type="info"
          showIcon
          title={enumLabel(report.subjectType)}
          description={GENERAL_REPORT_COPY}
          data-testid="general-report"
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
