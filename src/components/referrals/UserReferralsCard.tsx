'use client';

import { Alert, Card, Descriptions, Skeleton, Space, Typography } from 'antd';
import Link from 'next/link';

import { useUserReferralsQuery } from '@/api/referrals';
import { Bidi } from '@/components/text/Bidi';
import { errorText } from '@/lib/errors';
import { seatsText, type AdminUserReferrals } from '@/lib/referrals';
import { referralCodePath, userPath } from '@/lib/routes';

import { RedemptionsTable } from './RedemptionsTable';
import { CodeStateTags } from './ReferralTags';

/** A user's referral picture: their code, who brought them in, and who they invited. */
export function UserReferralsCard({ userId }: { userId: string }) {
  const referrals = useUserReferralsQuery(userId);

  return (
    <Card size="small" title="Referrals" data-testid="user-referrals">
      {referrals.isPending ? (
        <Skeleton active paragraph={{ rows: 3 }} />
      ) : referrals.isError || !referrals.data ? (
        <Alert
          type="error"
          showIcon
          title="Could not load referrals"
          description={errorText(referrals.error)}
        />
      ) : (
        <Space orientation="vertical" size="middle" className="w-full">
          <Descriptions size="small" column={{ xs: 1, md: 2 }}>
            <Descriptions.Item label="Their code">
              {referrals.data.code ? (
                <Space size="small" wrap>
                  <Link
                    href={referralCodePath(referrals.data.code.id, referrals.data.code.code)}
                    className="font-mono"
                  >
                    {referrals.data.code.displayCode}
                  </Link>
                  <CodeStateTags code={referrals.data.code} />
                  <Typography.Text type="secondary">
                    {seatsText(referrals.data.code)} seats used ·{' '}
                    {referrals.data.code.qualifiedCount} qualified
                  </Typography.Text>
                </Space>
              ) : (
                <Typography.Text type="secondary">No code yet</Typography.Text>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="Referred by">
              {referrals.data.referredBy ? (
                <ReferredBy referredBy={referrals.data.referredBy} />
              ) : (
                <Typography.Text type="secondary">Nobody</Typography.Text>
              )}
            </Descriptions.Item>
          </Descriptions>
          <div>
            <Typography.Text strong>Invited ({referrals.data.invitees.length})</Typography.Text>
            <RedemptionsTable
              items={referrals.data.invitees}
              emptyText="They have not invited anyone yet."
            />
          </div>
        </Space>
      )}
    </Card>
  );
}

/**
 * A campaign code links to its page; a personal code is reached from the
 * inviter's own page, which links it with the lookup hint the code page needs.
 */
function ReferredBy({ referredBy }: { referredBy: NonNullable<AdminUserReferrals['referredBy']> }) {
  return (
    <Space size="small" wrap>
      {referredBy.userId ? (
        <Link href={userPath(referredBy.userId)}>
          <Bidi>{referredBy.name ?? referredBy.userId}</Bidi>
        </Link>
      ) : (
        referredBy.name && <Bidi>{referredBy.name}</Bidi>
      )}
      {referredBy.kind === 'CAMPAIGN' ? (
        <Link href={referralCodePath(referredBy.codeId)}>Campaign code</Link>
      ) : (
        <Typography.Text type="secondary">via their personal code</Typography.Text>
      )}
    </Space>
  );
}
