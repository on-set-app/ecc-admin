import { CheckCircleOutlined, WarningOutlined } from '@ant-design/icons';
import { Alert, Card, Space, Tag, Typography } from 'antd';

import type { AdminProjectReviewView, ScamSignalKind } from '@/shared';

// Advisory by design: this card arms the reviewer, it never decides.
const KIND_LABELS: Record<ScamSignalKind, string> = {
  PAYMENT_REQUEST: 'Payment requested from talent',
  CONTACT_DETAILS: 'Phone / email in the listing (redacted)',
  OFF_PLATFORM_MESSAGING: 'Pushes contact off-platform',
};

interface SignalsCardProps {
  signals: AdminProjectReviewView['signals'];
  producer: AdminProjectReviewView['producer'];
}

export function SignalsCard({ signals, producer }: SignalsCardProps) {
  const producerFlags: string[] = [
    ...(signals.producerUnverified ? ['Producer not verified'] : []),
    ...(signals.producerIsNew ? [`New account (${producer.accountAgeDays}d)`] : []),
    ...(signals.producerHasRejections
      ? [`${producer.projectCounts.rejected} past rejection(s)`]
      : []),
  ];
  const clean = signals.flags.length === 0 && producerFlags.length === 0;

  return (
    <Card title="Signals" size="small" data-testid="signals-card">
      {clean ? (
        <Alert
          type="success"
          showIcon
          icon={<CheckCircleOutlined />}
          title="Nothing flagged"
          description="Established producer, no payment or contact language detected. Still read the listing."
        />
      ) : (
        <Space orientation="vertical" size="small" className="w-full">
          {producerFlags.length > 0 && (
            <div>
              {producerFlags.map((f) => (
                <Tag key={f} color="warning" icon={<WarningOutlined />}>
                  {f}
                </Tag>
              ))}
            </div>
          )}
          {signals.flags.length > 0 && (
            // A plain list: antd's List component is deprecated in v6.
            <ul className="m-0 list-none divide-y divide-neutral-200 p-0 dark:divide-neutral-700">
              {signals.flags.map((flag) => (
                <li key={`${flag.field}:${flag.kind}`} className="py-2">
                  <Space orientation="vertical" size={0}>
                    <Space size="small">
                      <Tag color="error">{KIND_LABELS[flag.kind]}</Tag>
                      <Typography.Text type="secondary" code>
                        {flag.field}
                      </Typography.Text>
                    </Space>
                    <Typography.Text italic>“{flag.excerpt}”</Typography.Text>
                  </Space>
                </li>
              ))}
            </ul>
          )}
          <Typography.Text type="secondary" className="text-xs">
            Signals are advisory — payment language also appears in legitimate rate discussions.
          </Typography.Text>
        </Space>
      )}
    </Card>
  );
}
