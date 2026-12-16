import { Descriptions, Space, Typography } from 'antd';
import type { ReactElement } from 'react';

import { Bidi } from '@/components/text/Bidi';
import {
  accountGroupLabel,
  accountTypeLabel,
  socialPlatformLabel,
} from '@/lib/producerAccountTypes';
import type { ProducerAdminAccountFields } from '@/shared/dto/producer';
import type { SocialLink } from '@/shared/dto/talent';
import type { ProducerAccountTypeTaxonomyView } from '@/shared/taxonomy/producer-account-types';

// =============================================================================
// A producer's account (round 4 set 3) as Descriptions rows, for every admin
// card that shows a producer: user detail and the project review. Returned as
// bare <Descriptions.Item> elements, not wrapped in a component, because
// Descriptions reads its direct children's props; each card places them.
// =============================================================================

const NONE = '—';
/** The API only stores https links; anything else is shown, never linked. */
const LINKABLE_PREFIX = 'https://';

export interface ProducerAccountItemsOptions {
  /** Columns the long rows (About, Links) take in a multi-column Descriptions. */
  wideSpan?: number;
}

function ContactPerson({ name, jobTitle }: { name: string | null; jobTitle: string | null }) {
  if (!name) return <>{NONE}</>;
  return (
    <span>
      <Bidi>{name}</Bidi>
      {jobTitle && (
        <Typography.Text type="secondary">
          {' · '}
          <Bidi>{jobTitle}</Bidi>
        </Typography.Text>
      )}
    </span>
  );
}

function SocialLinks({ links }: { links: SocialLink[] }) {
  if (links.length === 0) return <>{NONE}</>;
  return (
    <Space wrap size={[12, 4]}>
      {links.map(({ platform, url }) => {
        const label = socialPlatformLabel(platform);
        return url.startsWith(LINKABLE_PREFIX) ? (
          <a key={platform} href={url} title={url} target="_blank" rel="noopener noreferrer">
            {label}
          </a>
        ) : (
          <Typography.Text key={platform} type="secondary">
            {label}: {url}
          </Typography.Text>
        );
      })}
    </Space>
  );
}

export interface ProducerAccountItems {
  /** Group and type, e.g. "Production company · Media Production House". */
  accountType: ReactElement;
  contact: ReactElement;
  about: ReactElement;
  links: ReactElement;
}

export function producerAccountItems(
  producer: ProducerAdminAccountFields,
  accountTypes: ProducerAccountTypeTaxonomyView | undefined,
  { wideSpan = 1 }: ProducerAccountItemsOptions = {},
): ProducerAccountItems {
  return {
    accountType: (
      <Descriptions.Item key="account-type" label="Account type">
        <span data-testid="producer-account-type">
          {accountGroupLabel(producer.accountGroup)} ·{' '}
          {accountTypeLabel(accountTypes, producer.accountTypeKey)}
        </span>
      </Descriptions.Item>
    ),
    contact: (
      <Descriptions.Item key="contact" label="Contact person">
        <ContactPerson name={producer.contactName} jobTitle={producer.jobTitle} />
      </Descriptions.Item>
    ),
    about: (
      <Descriptions.Item key="about" label="About" span={wideSpan}>
        {producer.about ? (
          <div data-testid="producer-about" className="whitespace-pre-wrap">
            <Bidi>{producer.about}</Bidi>
          </div>
        ) : (
          NONE
        )}
      </Descriptions.Item>
    ),
    links: (
      <Descriptions.Item key="links" label="Links" span={wideSpan}>
        <SocialLinks links={producer.socialLinks} />
      </Descriptions.Item>
    ),
  };
}
