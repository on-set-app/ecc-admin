import { render, screen, within } from '@testing-library/react';
import { Descriptions } from 'antd';
import { describe, expect, it } from 'vitest';

import type { ProducerAdminAccountFields } from '@/shared/dto/producer';
import {
  PRODUCER_ACCOUNT_TYPE_TAXONOMY_SEED as SEED,
  type ProducerAccountTypeTaxonomyView,
} from '@/shared/taxonomy/producer-account-types';

import { producerAccountItems } from './producerAccountItems';

const PRODUCER: ProducerAdminAccountFields = {
  accountGroup: 'PRODUCTION_COMPANY',
  accountTypeKey: 'MEDIA_PRODUCTION_HOUSE',
  contactName: 'Omar Said',
  jobTitle: 'Head of production',
  about: 'Short films and ads.\nBased in Cairo.',
  socialLinks: [
    { platform: 'LINKEDIN', url: 'https://www.linkedin.com/company/nile-films' },
    { platform: 'WEBSITE', url: 'https://nilefilms.example' },
  ],
};

/** The seed with the production company's default type archived. */
const ARCHIVED_DEFAULT: ProducerAccountTypeTaxonomyView = {
  revision: 3,
  groups: SEED.groups.map((g) => ({
    ...g,
    types: g.types.map((t) => (t.key === 'MEDIA_PRODUCTION_HOUSE' ? { ...t, archived: true } : t)),
  })),
};

function renderItems(
  producer: ProducerAdminAccountFields,
  view: ProducerAccountTypeTaxonomyView | undefined = SEED,
) {
  const items = producerAccountItems(producer, view);
  render(
    <Descriptions size="small" column={1}>
      {items.accountType}
      {items.contact}
      {items.about}
      {items.links}
    </Descriptions>,
  );
}

/** The value cell next to a Descriptions label. */
function cell(label: string): HTMLElement {
  const th = screen.getByText(label).closest('th, .ant-descriptions-item-label')!;
  return th.nextElementSibling as HTMLElement;
}

describe('producerAccountItems', () => {
  it('names the account group and the type from the admin list', () => {
    renderItems(PRODUCER);
    expect(screen.getByTestId('producer-account-type')).toHaveTextContent(
      'Production company · Media Production House',
    );
  });

  it('marks an archived type, and humanizes a key the list does not have', () => {
    renderItems(PRODUCER, ARCHIVED_DEFAULT);
    expect(screen.getByTestId('producer-account-type')).toHaveTextContent(
      'Media Production House (archived)',
    );
  });

  it('humanizes the key while the list is loading', () => {
    renderItems(
      { ...PRODUCER, accountGroup: 'AGENCY', accountTypeKey: 'CASTING_AGENCY' },
      undefined,
    );
    expect(screen.getByTestId('producer-account-type')).toHaveTextContent(
      'Agency · Casting agency',
    );
  });

  it('shows the contact person with their job title', () => {
    renderItems(PRODUCER);
    expect(cell('Contact person')).toHaveTextContent('Omar Said · Head of production');
  });

  it('shows a dash for an individual, who has no contact person, about or links', () => {
    renderItems({
      ...PRODUCER,
      accountGroup: 'INDEPENDENT',
      accountTypeKey: 'PRODUCER',
      contactName: null,
      jobTitle: null,
      about: null,
      socialLinks: [],
    });
    expect(cell('Contact person')).toHaveTextContent('—');
    expect(cell('About')).toHaveTextContent('—');
    expect(cell('Links')).toHaveTextContent('—');
  });

  it('keeps the line breaks of the about text', () => {
    renderItems(PRODUCER);
    const about = screen.getByTestId('producer-about');
    expect(about.textContent).toBe('Short films and ads.\nBased in Cairo.');
    expect(about).toHaveClass('whitespace-pre-wrap');
  });

  it('links each social profile in a new tab, LinkedIn included', () => {
    renderItems(PRODUCER);
    const links = within(cell('Links')).getAllByRole('link');
    expect(links.map((a) => a.textContent)).toEqual(['LinkedIn', 'Website']);
    expect(links[0]).toHaveAttribute('href', 'https://www.linkedin.com/company/nile-films');
    expect(links[0]).toHaveAttribute('target', '_blank');
    expect(links[0]).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('does not link an address that is not https', () => {
    renderItems({
      ...PRODUCER,
      socialLinks: [{ platform: 'WEBSITE', url: 'javascript:alert(1)' }],
    });
    expect(within(cell('Links')).queryByRole('link')).toBeNull();
    expect(cell('Links')).toHaveTextContent('Website: javascript:alert(1)');
  });
});
