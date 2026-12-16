'use client';

import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { Alert, Button, Input, Select, Space, Table, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { useReferralCodesQuery } from '@/api/referrals';
import { Bidi } from '@/components/text/Bidi';
import { formatCalendarDate } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { enumOptions } from '@/lib/labels';
import {
  codeTitle,
  ReferralCodeKindValues,
  ReferralCodeStatusValues,
  seatsText,
  type AdminReferralCode,
  type ReferralCodeFilters,
  type ReferralCodeKind,
  type ReferralCodeStatus,
} from '@/lib/referrals';
import { referralCodePath, ROUTES, userPath } from '@/lib/routes';
import { ALL_FILTER, readEnumParam, withParams } from '@/lib/urlFilters';

import { CodeActions } from './CodeActions';
import { CodeFormModal } from './CodeFormModal';
import { ReferralsTabs } from './ReferralsTabs';
import { CodeKindTag, CodeStateTags } from './ReferralTags';

const columns: ColumnsType<AdminReferralCode> = [
  {
    title: 'Code',
    key: 'code',
    minWidth: 200,
    render: (_, c) => (
      <Space orientation="vertical" size={0}>
        <Link href={referralCodePath(c.id, c.code)} className="font-mono">
          {c.displayCode}
        </Link>
        <Typography.Text type="secondary" className="text-xs">
          <Bidi>{codeTitle(c)}</Bidi>
          {c.kind === 'CAMPAIGN' && c.partnerName ? (
            <>
              {' · '}
              <Bidi>{c.partnerName}</Bidi>
            </>
          ) : null}
        </Typography.Text>
      </Space>
    ),
  },
  {
    title: 'Kind',
    dataIndex: 'kind',
    key: 'kind',
    width: 110,
    render: (kind: ReferralCodeKind) => <CodeKindTag kind={kind} />,
  },
  {
    title: 'Owner',
    key: 'owner',
    width: 180,
    responsive: ['lg'],
    render: (_, c) =>
      c.ownerUserId ? (
        <Link href={userPath(c.ownerUserId)} onClick={(e) => e.stopPropagation()}>
          <Bidi>{c.ownerName ?? c.ownerUserId}</Bidi>
        </Link>
      ) : (
        '—'
      ),
  },
  {
    title: 'Status',
    key: 'status',
    width: 150,
    render: (_, c) => <CodeStateTags code={c} />,
  },
  { title: 'Seats used', key: 'seats', width: 110, render: (_, c) => seatsText(c) },
  {
    title: 'Qualified',
    dataIndex: 'qualifiedCount',
    key: 'qualifiedCount',
    width: 100,
    responsive: ['md'],
  },
  {
    title: 'Flagged',
    dataIndex: 'flaggedCount',
    key: 'flaggedCount',
    width: 90,
    responsive: ['md'],
  },
  {
    title: 'Ends',
    dataIndex: 'expiresAt',
    key: 'expiresAt',
    width: 120,
    responsive: ['xl'],
    render: (d: string | null) => (d ? formatCalendarDate(d) : '—'),
  },
  {
    title: '',
    key: 'actions',
    width: 250,
    render: (_, c) => <CodeActions code={c} />,
  },
];

function readFilters(params: URLSearchParams): ReferralCodeFilters {
  return {
    kind: readEnumParam(params, 'kind', ReferralCodeKindValues),
    status: readEnumParam(params, 'status', ReferralCodeStatusValues),
    q: params.get('q') ?? undefined,
  };
}

/** Every code, personal and campaign: filter, search, create, and act on one. */
export function ReferralCodesPage() {
  const params = useSearchParams();
  const pathname = usePathname() ?? ROUTES.REFERRALS;
  const router = useRouter();
  const filters = readFilters(params);
  const list = useReferralCodesQuery(filters);
  const [creating, setCreating] = useState(false);
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];

  const apply = (changes: Record<string, string | undefined>) =>
    router.replace(withParams(pathname, params, changes));

  return (
    <Space orientation="vertical" size="middle" className="w-full">
      <Space className="w-full justify-between" align="center" wrap>
        <Typography.Title level={3} className="!mb-0">
          Referrals
        </Typography.Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
          New campaign code
        </Button>
      </Space>
      <ReferralsTabs />
      <div className="flex flex-wrap gap-2">
        <Select<string>
          aria-label="Kind"
          size="large"
          value={filters.kind ?? ALL_FILTER}
          onChange={(v) => apply({ kind: v === ALL_FILTER ? undefined : v })}
          style={{ width: 150 }}
          options={[
            { value: ALL_FILTER, label: 'All kinds' },
            ...enumOptions(ReferralCodeKindValues),
          ]}
        />
        <Select<string>
          aria-label="Status"
          size="large"
          value={filters.status ?? ALL_FILTER}
          onChange={(v) =>
            apply({ status: v === ALL_FILTER ? undefined : (v as ReferralCodeStatus) })
          }
          style={{ width: 150 }}
          options={[
            { value: ALL_FILTER, label: 'Any status' },
            ...enumOptions(ReferralCodeStatusValues),
          ]}
        />
        <Input.Search
          key={filters.q ?? ''}
          placeholder="Code, label, partner, or owner"
          prefix={<SearchOutlined />}
          allowClear
          enterButton="Search"
          size="large"
          className="min-w-0 flex-1 basis-64"
          defaultValue={filters.q ?? ''}
          onSearch={(value) => apply({ q: value.trim() || undefined })}
        />
      </div>
      {list.isError && (
        <Alert
          type="error"
          showIcon
          title="Could not load referral codes"
          description={errorText(list.error)}
        />
      )}
      {!list.isError && (
        <>
          <Table<AdminReferralCode>
            rowKey="id"
            columns={columns}
            dataSource={items}
            loading={list.isPending}
            size="middle"
            tableLayout="auto"
            pagination={false}
            locale={{
              emptyText:
                filters.q || filters.kind || filters.status ? 'No code matches.' : 'No codes yet.',
            }}
            onRow={(c) => ({
              onClick: () => router.push(referralCodePath(c.id, c.code)),
              style: { cursor: 'pointer' },
            })}
          />
          {list.hasNextPage && (
            <div className="text-center">
              <Button onClick={() => list.fetchNextPage()} loading={list.isFetchingNextPage}>
                Load more
              </Button>
            </div>
          )}
        </>
      )}
      {creating && (
        <CodeFormModal
          onClose={() => setCreating(false)}
          onSaved={(code) => router.push(referralCodePath(code.id, code.code))}
        />
      )}
    </Space>
  );
}
