import { Descriptions } from 'antd';

import { useProducerAccountTypesQuery } from '@/api/producerAccountTypes';
import { producerAccountItems } from '@/components/producers/producerAccountItems';
import { ProducerCaseSummary } from '@/components/verifications/ProducerCase';
import { formatDateTime } from '@/lib/dates';
import { enumLabel } from '@/lib/labels';
import type { AdminProducerProfileView } from '@/shared';

/** Columns of the user detail's profile card; About, Links and verification take a full row. */
const COLUMNS = 2;

/**
 * The producer side of a user's profile card: company, account group and type
 * (round 4 set 3), contact person, business verification, about and links.
 */
export function ProducerProfileDetails({ profile }: { profile: AdminProducerProfileView }) {
  const accountTypes = useProducerAccountTypesQuery();
  const account = producerAccountItems(profile, accountTypes.data, { wideSpan: COLUMNS });
  return (
    <Descriptions size="small" column={COLUMNS}>
      <Descriptions.Item label="Company">{profile.companyName}</Descriptions.Item>
      {account.accountType}
      {account.contact}
      <Descriptions.Item label="Entity">{enumLabel(profile.entityType)}</Descriptions.Item>
      <Descriptions.Item label="Location">
        {profile.city}, {profile.governorate}
      </Descriptions.Item>
      <Descriptions.Item label="Can search talent">
        {profile.canSearchTalent ? 'yes' : 'no'}
      </Descriptions.Item>
      <Descriptions.Item label="First approval">
        {formatDateTime(profile.firstProjectApprovedAt)}
      </Descriptions.Item>
      <Descriptions.Item label="Rating">
        {profile.ratingAvg ?? '—'} ({profile.ratingCount})
      </Descriptions.Item>
      <Descriptions.Item label="Business verification" span={COLUMNS}>
        <ProducerCaseSummary
          entityType={profile.entityType}
          summary={profile.verificationSummary}
        />
      </Descriptions.Item>
      {account.about}
      {account.links}
    </Descriptions>
  );
}
