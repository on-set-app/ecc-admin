import { Card, Descriptions, Tag, Typography } from 'antd';
import { format } from 'date-fns';

import { useProducerAccountTypesQuery } from '@/api/producerAccountTypes';
import { producerAccountItems } from '@/components/producers/producerAccountItems';
import { ProducerCaseSummary } from '@/components/verifications/ProducerCase';
import { CALENDAR_DATE_FMT } from '@/lib/dates';
import { enumLabel } from '@/lib/labels';
import type { AdminProjectProducerView } from '@/shared';

const since = (value: string) => format(new Date(value), CALENDAR_DATE_FMT);

/**
 * The project review's producer panel: who is publishing, their account group
 * and type (round 4 set 3), verification, history, and what they say about
 * themselves.
 */
export function ProducerCard({ producer }: { producer: AdminProjectProducerView }) {
  const accountTypes = useProducerAccountTypesQuery();
  const account = producerAccountItems(producer, accountTypes.data);
  return (
    <Card title="Producer" size="small" data-testid="producer-card">
      <Descriptions size="small" column={1}>
        <Descriptions.Item label="Company">{producer.companyName}</Descriptions.Item>
        {account.accountType}
        {account.contact}
        <Descriptions.Item label="Entity">{enumLabel(producer.entityType)}</Descriptions.Item>
        <Descriptions.Item label="Location">
          {producer.city}, {producer.governorate}
        </Descriptions.Item>
        <Descriptions.Item label="Verified">
          {producer.verified ? <Tag color="success">Yes</Tag> : <Tag color="warning">No</Tag>}
          {producer.verificationStatus && (
            <Typography.Text type="secondary">
              {' '}
              ({enumLabel(producer.verificationStatus)})
            </Typography.Text>
          )}
        </Descriptions.Item>
        <Descriptions.Item label="Business verification">
          <ProducerCaseSummary
            entityType={producer.entityType}
            summary={producer.verificationSummary}
          />
        </Descriptions.Item>
        <Descriptions.Item label="Account">
          {producer.fullName ?? '—'} · {producer.phone ?? 'no phone'}
        </Descriptions.Item>
        <Descriptions.Item label="Since">
          {since(producer.accountCreatedAt)} ({producer.accountAgeDays}d)
        </Descriptions.Item>
        <Descriptions.Item label="Projects">
          {producer.projectCounts.total} total · {producer.projectCounts.published} published ·{' '}
          {producer.projectCounts.rejected} rejected · {producer.projectCounts.pendingReview}{' '}
          pending
        </Descriptions.Item>
        {account.about}
        {account.links}
      </Descriptions>
    </Card>
  );
}
