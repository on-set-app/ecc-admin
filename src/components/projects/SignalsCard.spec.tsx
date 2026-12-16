import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { AdminProjectReviewView } from '@/shared';

import { SignalsCard } from './SignalsCard';

const producer: AdminProjectReviewView['producer'] = {
  id: 'prod-1',
  companyName: 'Nile Films',
  companyType: 'studio',
  city: 'Cairo',
  governorate: 'Cairo',
  verified: false,
  verificationStatus: null,
  entityType: 'COMPANY',
  verificationSummary: {
    state: 'NOT_SUBMITTED',
    approvedAt: null,
    expiresAt: null,
    missingKinds: ['COMMERCIAL_REGISTRY', 'TAX_ID', 'REPRESENTATIVE_ID'],
  },
  fullName: null,
  phone: null,
  accountCreatedAt: '2026-08-19T00:00:00.000Z',
  accountAgeDays: 2,
  projectCounts: { total: 3, published: 0, rejected: 2, pendingReview: 1 },
  accountGroup: 'PRODUCTION_COMPANY',
  accountTypeKey: 'MEDIA_PRODUCTION_HOUSE',
  contactName: null,
  jobTitle: null,
  about: null,
  socialLinks: [],
};

describe('<SignalsCard>', () => {
  it('shows a calm state when nothing is flagged', () => {
    render(
      <SignalsCard
        producer={{ ...producer, verified: true, accountAgeDays: 400 }}
        signals={{
          flags: [],
          producerIsNew: false,
          producerUnverified: false,
          producerHasRejections: false,
        }}
      />,
    );

    expect(screen.getByText('Nothing flagged')).toBeInTheDocument();
  });

  it('lists producer context flags and each text flag with its field and excerpt', () => {
    render(
      <SignalsCard
        producer={producer}
        signals={{
          flags: [
            { kind: 'PAYMENT_REQUEST', field: 'roles[0].description', excerpt: '…pay a deposit…' },
            { kind: 'OFF_PLATFORM_MESSAGING', field: 'description', excerpt: '…WhatsApp me…' },
          ],
          producerIsNew: true,
          producerUnverified: true,
          producerHasRejections: true,
        }}
      />,
    );

    expect(screen.getByText('Producer not verified')).toBeInTheDocument();
    expect(screen.getByText('New account (2d)')).toBeInTheDocument();
    expect(screen.getByText('2 past rejection(s)')).toBeInTheDocument();
    expect(screen.getByText('Payment requested from talent')).toBeInTheDocument();
    expect(screen.getByText('roles[0].description')).toBeInTheDocument();
    expect(screen.getByText(/pay a deposit/)).toBeInTheDocument();
    expect(screen.getByText('Pushes contact off-platform')).toBeInTheDocument();
    expect(screen.queryByText('Nothing flagged')).not.toBeInTheDocument();
  });
});
