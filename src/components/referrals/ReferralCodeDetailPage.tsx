'use client';

import { ArrowLeftOutlined } from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Row,
  Skeleton,
  Space,
  Statistic,
  Typography,
} from 'antd';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';

import { useRedemptionsQuery, useReferralCodeQuery } from '@/api/referrals';
import { Bidi } from '@/components/text/Bidi';
import { formatCalendarDate, formatDateTime } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { codeTitle, referralLink, seatsLeft, type AdminReferralCode } from '@/lib/referrals';
import { ROUTES, userPath } from '@/lib/routes';

import { CodeActions } from './CodeActions';
import { RedemptionsTable } from './RedemptionsTable';
import { CodeKindTag, CodeStateTags } from './ReferralTags';

const BackLink = () => (
  <Link href={ROUTES.REFERRALS}>
    <ArrowLeftOutlined /> All codes
  </Link>
);

/** One code: its numbers, its settings, and everyone who joined through it. */
export function ReferralCodeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const hint = useSearchParams().get('code');
  const code = useReferralCodeQuery(id, hint);

  return (
    <Space orientation="vertical" size="middle" className="w-full">
      {code.isPending ? (
        <Skeleton active paragraph={{ rows: 4 }} />
      ) : code.isError ? (
        <Alert
          type="error"
          showIcon
          title="Could not load this code"
          description={errorText(code.error)}
          action={<BackLink />}
        />
      ) : code.data ? (
        <CodeSummary code={code.data} />
      ) : (
        <>
          <BackLink />
          <Alert
            type="warning"
            showIcon
            title="Code details unavailable"
            description="This code could not be found in the code list. Open it from the Codes table or its owner's page. Who joined through it is listed below."
          />
        </>
      )}
      <Redemptions codeId={id} />
    </Space>
  );
}

function CodeSummary({ code }: { code: AdminReferralCode }) {
  return (
    <>
      <Space className="w-full justify-between" align="start" wrap>
        <Space orientation="vertical" size={0}>
          <BackLink />
          <Typography.Title level={3} className="!mb-0 font-mono" data-testid="code-title">
            {code.displayCode}
          </Typography.Title>
          <Typography.Text type="secondary">
            <Bidi>{codeTitle(code)}</Bidi>
          </Typography.Text>
          <Space size="small" className="mt-1">
            <CodeKindTag kind={code.kind} />
            <CodeStateTags code={code} />
          </Space>
        </Space>
        <CodeActions code={code} size="middle" />
      </Space>

      <Row gutter={[16, 16]}>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic
              title="Seats used"
              value={code.usesCount}
              suffix={`/ ${code.maxUses}`}
              data-testid="stat-seats"
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="Seats left" value={seatsLeft(code)} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="Qualified" value={code.qualifiedCount} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="Flagged" value={code.flaggedCount} />
          </Card>
        </Col>
      </Row>

      <Card size="small" title="Details">
        <Descriptions size="small" column={{ xs: 1, md: 2 }}>
          <Descriptions.Item label="Link">
            <Typography.Text copyable>{referralLink(code.code)}</Typography.Text>
          </Descriptions.Item>
          <Descriptions.Item label="Stored as">
            <Typography.Text code>{code.code}</Typography.Text>
          </Descriptions.Item>
          {code.kind === 'PERSONAL' ? (
            <Descriptions.Item label="Owner">
              {code.ownerUserId ? (
                <Link href={userPath(code.ownerUserId)}>
                  <Bidi>{code.ownerName ?? code.ownerUserId}</Bidi>
                </Link>
              ) : (
                '—'
              )}
            </Descriptions.Item>
          ) : (
            <>
              <Descriptions.Item label="Label">
                <Bidi>{code.label ?? '—'}</Bidi>
              </Descriptions.Item>
              <Descriptions.Item label="Partner">
                <Bidi>{code.partnerName ?? '—'}</Bidi>
              </Descriptions.Item>
            </>
          )}
          <Descriptions.Item label="Ends">
            {code.expiresAt ? formatCalendarDate(code.expiresAt) : 'No end date'}
          </Descriptions.Item>
          <Descriptions.Item label="Created">{formatDateTime(code.createdAt)}</Descriptions.Item>
        </Descriptions>
      </Card>
    </>
  );
}

function Redemptions({ codeId }: { codeId: string }) {
  const redemptions = useRedemptionsQuery(codeId);
  const items = redemptions.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Card size="small" title="Joined through this code">
      {redemptions.isError ? (
        <Alert
          type="error"
          showIcon
          title="Could not load who joined"
          description={errorText(redemptions.error)}
        />
      ) : (
        <Space orientation="vertical" size="small" className="w-full">
          <RedemptionsTable
            items={items}
            loading={redemptions.isPending}
            emptyText="No one has joined with this code yet."
          />
          {redemptions.hasNextPage && (
            <div className="text-center">
              <Button
                onClick={() => redemptions.fetchNextPage()}
                loading={redemptions.isFetchingNextPage}
              >
                Load more
              </Button>
            </div>
          )}
        </Space>
      )}
    </Card>
  );
}
