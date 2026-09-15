'use client';

import { SearchOutlined } from '@ant-design/icons';
import { Alert, Input, Select, Space, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { format } from 'date-fns';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

import { isSearchable, useAdminUsersQuery, type UserListFilters } from '@/api/users';
import {
  ADMIN_USER_LIST_PAGE_SIZE,
  ADMIN_USER_SEARCH_MIN_LENGTH,
  UserRoleValues,
  type AdminUserSummary,
  type UserRole,
} from '@/shared';

const columns: ColumnsType<AdminUserSummary> = [
  {
    title: 'Name',
    key: 'name',
    render: (_, u) => (
      <Space orientation="vertical" size={0}>
        <Link href={`/users/${u.id}`}>{u.displayName ?? u.fullName ?? u.id}</Link>
        {u.fullName && u.displayName && u.fullName !== u.displayName && (
          <Typography.Text type="secondary" className="text-xs">
            {u.fullName}
          </Typography.Text>
        )}
      </Space>
    ),
  },
  { title: 'Role', dataIndex: 'role', key: 'role', width: 110 },
  { title: 'Phone', dataIndex: 'phone', key: 'phone', width: 160, render: (p) => p ?? '—' },
  { title: 'Email', dataIndex: 'email', key: 'email', width: 220, render: (e) => e ?? '—' },
  {
    title: 'Verified',
    dataIndex: 'verified',
    key: 'verified',
    width: 100,
    render: (v: boolean) => (v ? <Tag color="success">yes</Tag> : <Tag>no</Tag>),
  },
  {
    title: 'Joined',
    dataIndex: 'createdAt',
    key: 'createdAt',
    width: 140,
    render: (d: string) => format(new Date(d), 'd MMM yyyy'),
  },
  {
    title: 'State',
    key: 'state',
    width: 110,
    render: (_, u) =>
      u.deletedAt ? (
        <Tag color="error">deleted</Tag>
      ) : u.suspendedAt ? (
        <Tag color="warning">suspended</Tag>
      ) : (
        <Tag color="success">active</Tag>
      ),
  },
];

const ROLE_VALUES = UserRoleValues as readonly string[];

/** Filters live in the URL so a page/search can be shared or refreshed. */
function readFilters(params: URLSearchParams): UserListFilters {
  const role = params.get('role');
  const page = Number(params.get('page') ?? '1');
  return {
    q: params.get('q') ?? undefined,
    role: role && ROLE_VALUES.includes(role) ? (role as UserRole) : undefined,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

function toHref(filters: UserListFilters): string {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.role) params.set('role', filters.role);
  if (filters.page && filters.page > 1) params.set('page', String(filters.page));
  const qs = params.toString();
  return qs ? `/users?${qs}` : '/users';
}

function UsersList() {
  const params = useSearchParams();
  const router = useRouter();
  const filters = readFilters(params);
  const list = useAdminUsersQuery(filters);
  const tooShort = !isSearchable(filters.q);

  // Every filter change restarts at page 1; paging keeps the filters.
  const apply = (next: Partial<UserListFilters>) =>
    router.replace(toHref({ ...filters, page: 1, ...next }));

  return (
    <Space orientation="vertical" size="middle" className="w-full">
      <Typography.Title level={3} className="!mb-0">
        Users
      </Typography.Title>
      <Space.Compact className="w-full" size="large">
        <Select<UserRole | 'ALL'>
          value={filters.role ?? 'ALL'}
          onChange={(v) => apply({ role: v === 'ALL' ? undefined : v })}
          style={{ width: 160 }}
          options={[
            { value: 'ALL', label: 'All roles' },
            ...UserRoleValues.map((r) => ({ value: r, label: r })),
          ]}
        />
        <Input.Search
          placeholder="Phone (01…), email, name, company, or user id"
          prefix={<SearchOutlined />}
          allowClear
          enterButton="Search"
          defaultValue={filters.q ?? ''}
          onSearch={(value) => apply({ q: value.trim() || undefined })}
        />
      </Space.Compact>
      {tooShort && (
        <Typography.Text type="secondary">
          Type at least {ADMIN_USER_SEARCH_MIN_LENGTH} characters, or clear the search to list
          everyone.
        </Typography.Text>
      )}
      {list.isError && (
        <Alert
          type="error"
          showIcon
          title="Could not load users"
          description={String(list.error)}
        />
      )}
      {!tooShort && (
        <Table<AdminUserSummary>
          rowKey="id"
          columns={columns}
          dataSource={list.data?.items ?? []}
          loading={list.isPending || list.isFetching}
          size="middle"
          locale={{ emptyText: filters.q ? 'No one matches.' : 'No users yet.' }}
          pagination={{
            current: list.data?.page ?? filters.page ?? 1,
            pageSize: list.data?.pageSize ?? ADMIN_USER_LIST_PAGE_SIZE,
            total: list.data?.total ?? 0,
            showSizeChanger: false,
            showTotal: (total) => `${total} user${total === 1 ? '' : 's'}`,
            onChange: (page) => router.replace(toHref({ ...filters, page })),
          }}
          onRow={(u) => ({
            onClick: () => router.push(`/users/${u.id}`),
            style: { cursor: 'pointer' },
          })}
        />
      )}
    </Space>
  );
}

export default function UsersPage() {
  return (
    <Suspense>
      <UsersList />
    </Suspense>
  );
}
