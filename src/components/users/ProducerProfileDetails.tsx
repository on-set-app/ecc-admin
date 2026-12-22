import { Descriptions, Space, Typography } from 'antd';

import { useProducerAccountTypesQuery } from '@/api/producerAccountTypes';
import { producerAccountItems } from '@/components/producers/producerAccountItems';
import { ProducerCaseSummary } from '@/components/verifications/ProducerCase';
import { formatDateTime } from '@/lib/dates';
import { countryLabel, enumLabel } from '@/lib/labels';
import type { AdminProducerProfileView } from '@/shared';

/** Columns of the user detail's profile card; About, Links and verification take a full row. */
const COLUMNS = 2;
/** The API only stores https links (UX phase B3b); anything else is shown, never linked. */
const LINKABLE_PREFIX = 'https://';

function PortfolioLinks({ links }: { links: readonly string[] }) {
  if (links.length === 0) return <>—</>;
  return (
    <Space orientation="vertical" size={0} data-testid="producer-portfolio">
      {links.map((url) =>
        url.startsWith(LINKABLE_PREFIX) ? (
          <a key={url} href={url} target="_blank" rel="noopener noreferrer">
            {url}
          </a>
        ) : (
          <Typography.Text key={url} type="secondary">
            {url}
          </Typography.Text>
        ),
      )}
    </Space>
  );
}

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
      {/* UX phase B3b: optional on the wire; an API that predates it sends neither. */}
      {profile.country && (
        <Descriptions.Item label="Country">{countryLabel(profile.country)}</Descriptions.Item>
      )}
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
      {profile.portfolioLinks && (
        <Descriptions.Item label="Portfolio" span={COLUMNS}>
          <PortfolioLinks links={profile.portfolioLinks} />
        </Descriptions.Item>
      )}
    </Descriptions>
  );
}
