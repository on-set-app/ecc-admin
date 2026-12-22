'use client';

import { Alert, Descriptions, Space, Tag, Typography } from 'antd';
import Link from 'next/link';

import { Bidi } from '@/components/text/Bidi';
import { formatDateTime } from '@/lib/dates';
import { enumLabel } from '@/lib/labels';
import { userPath } from '@/lib/routes';
import type { AdminSupportRequestView } from '@/shared';

import { requesterLabel, resolverLabel, SUPPORT_STATUS_COLORS } from './supportLook';

/** Kept as typed: a message keeps its line breaks, in either direction. */
const KEEP_LINES = { whiteSpace: 'pre-wrap' } as const;

/** The support inbox drawer's body: who wrote, what they wrote, and how it was resolved. */
export function SupportRequestDetails({ request }: { request: AdminSupportRequestView }) {
  const { requester } = request;
  return (
    <Space orientation="vertical" size="middle" className="w-full">
      {request.flagged && (
        <Alert
          type="warning"
          showIcon
          title="Contact details were hidden"
          description="Phone numbers, emails, handles or links in this request were replaced with [hidden] before it was stored."
          data-testid="support-flagged"
        />
      )}
      <Descriptions size="small" column={1} title="Request">
        <Descriptions.Item label="From">
          <Link href={userPath(requester.userId)}>
            <Bidi>{requesterLabel(request)}</Bidi>
          </Link>
          <Typography.Text type="secondary"> · {enumLabel(requester.role)}</Typography.Text>
        </Descriptions.Item>
        <Descriptions.Item label="Email">
          {requester.email ? <Typography.Text copyable>{requester.email}</Typography.Text> : '—'}
        </Descriptions.Item>
        <Descriptions.Item label="Sent">{formatDateTime(request.createdAt)}</Descriptions.Item>
        <Descriptions.Item label="Status">
          <Tag color={SUPPORT_STATUS_COLORS[request.status]}>{enumLabel(request.status)}</Tag>
          {request.flagged && <Tag color="error">flagged</Tag>}
        </Descriptions.Item>
        <Descriptions.Item label="Subject">
          <Bidi>{request.subject}</Bidi>
        </Descriptions.Item>
        <Descriptions.Item label="Message">
          <Typography.Paragraph
            dir="auto"
            style={KEEP_LINES}
            className="!mb-0"
            data-testid="support-message"
          >
            {request.message}
          </Typography.Paragraph>
        </Descriptions.Item>
      </Descriptions>
      {request.status === 'RESOLVED' && (
        <Descriptions size="small" column={1} title="Resolution" data-testid="support-resolution">
          <Descriptions.Item label="Resolved">
            {formatDateTime(request.resolvedAt)} by {resolverLabel(request)}
          </Descriptions.Item>
          <Descriptions.Item label="Note (internal)">
            <Typography.Paragraph dir="auto" style={KEEP_LINES} className="!mb-0">
              {request.resolutionNote ?? '—'}
            </Typography.Paragraph>
          </Descriptions.Item>
        </Descriptions>
      )}
      <Descriptions size="small" column={1}>
        <Descriptions.Item label="Request id">
          <Typography.Text copyable className="text-xs">
            {request.id}
          </Typography.Text>
        </Descriptions.Item>
      </Descriptions>
    </Space>
  );
}
