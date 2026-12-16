'use client';

import { Space, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import Link from 'next/link';

import { Bidi } from '@/components/text/Bidi';
import { formatDateTime } from '@/lib/dates';
import type { AdminReferralRedemption } from '@/lib/referrals';
import { userPath } from '@/lib/routes';

const columns: ColumnsType<AdminReferralRedemption> = [
  {
    title: 'Talent',
    key: 'user',
    minWidth: 180,
    render: (_, r) => (
      <Space orientation="vertical" size={0}>
        <Link href={userPath(r.userId)}>
          <Bidi>{r.userName ?? r.userId}</Bidi>
        </Link>
        {r.email && <span className="text-xs opacity-70">{r.email}</span>}
      </Space>
    ),
  },
  {
    title: 'Joined',
    dataIndex: 'redeemedAt',
    key: 'redeemedAt',
    width: 160,
    render: formatDateTime,
  },
  {
    title: 'Qualified',
    dataIndex: 'qualifiedAt',
    key: 'qualifiedAt',
    width: 160,
    render: (d: string | null) => (d ? formatDateTime(d) : <Tag>Not yet</Tag>),
  },
  {
    title: 'Flags',
    key: 'flags',
    width: 180,
    render: (_, r) =>
      r.flagged || r.suspended ? (
        <Space size={4} wrap>
          {r.flagged && (
            <Tag
              color="warning"
              title="Same device as the inviter: counts as a sign-up, never as qualified"
            >
              Flagged
            </Tag>
          )}
          {r.suspended && <Tag color="error">Suspended</Tag>}
        </Space>
      ) : (
        '—'
      ),
  },
];

interface RedemptionsTableProps {
  items: AdminReferralRedemption[];
  loading?: boolean;
  emptyText?: string;
}

/** Who joined through a code: used on the code page and on a user's Referrals card. */
export function RedemptionsTable({
  items,
  loading,
  emptyText = 'No one yet.',
}: RedemptionsTableProps) {
  return (
    <Table<AdminReferralRedemption>
      rowKey="id"
      size="small"
      tableLayout="auto"
      pagination={false}
      columns={columns}
      dataSource={items}
      loading={loading}
      locale={{ emptyText }}
    />
  );
}
