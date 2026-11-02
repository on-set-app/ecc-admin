'use client';

import { Alert, Button, Input, Select, Space, Table, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

import { useAuditFacetsQuery, useAuditQuery, type AuditFilters } from '@/api/audit';
import { auditSubjectHref } from '@/lib/auditLinks';
import { formatDateTime } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { withParams } from '@/lib/urlFilters';
import { ADMIN_AUDIT_PAGE_SIZE, type AdminAuditRow } from '@/shared';

const PATH = '/audit';

function paramsText(params: AdminAuditRow['params']): string {
  if (!params) return '—';
  const entries = Object.entries(params).filter(
    ([, v]) => v !== null && v !== undefined && v !== '',
  );
  return entries.length ? entries.map(([k, v]) => `${k}: ${String(v)}`).join(' · ') : '—';
}

const columns: ColumnsType<AdminAuditRow> = [
  { title: 'When', dataIndex: 'createdAt', key: 'createdAt', width: 160, render: formatDateTime },
  {
    title: 'Admin',
    key: 'actor',
    width: 200,
    responsive: ['md'],
    render: (_, r) => r.actor?.email ?? r.actor?.userId ?? '—',
  },
  { title: 'Action', dataIndex: 'action', key: 'action', width: 220 },
  {
    title: 'Subject',
    key: 'subject',
    render: (_, r) => {
      const href = auditSubjectHref(r);
      const label = r.subjectType ? `${r.subjectType} · ${r.subjectId ?? ''}` : '—';
      return href ? <Link href={href}>{label}</Link> : label;
    },
  },
  {
    title: 'Details',
    dataIndex: 'params',
    key: 'params',
    responsive: ['lg'],
    render: (p: AdminAuditRow['params']) => (
      <Typography.Text type="secondary" className="text-xs">
        {paramsText(p)}
      </Typography.Text>
    ),
  },
];

function readFilters(params: URLSearchParams): AuditFilters {
  const page = Number(params.get('page') ?? '1');
  return {
    actorId: params.get('actorId') ?? undefined,
    action: params.get('action') ?? undefined,
    subjectType: params.get('subjectType') ?? undefined,
    subjectId: params.get('subjectId') ?? undefined,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

function AuditTrail() {
  const params = useSearchParams();
  const router = useRouter();
  const filters = readFilters(new URLSearchParams(params.toString()));
  const list = useAuditQuery(filters);
  const facets = useAuditFacetsQuery();

  const apply = (changes: Partial<Record<keyof AuditFilters, string | number | undefined>>) =>
    router.replace(withParams(PATH, params, { page: undefined, ...changes }));

  return (
    <Space orientation="vertical" size="middle" className="w-full">
      <Typography.Title level={3} className="!mb-0">
        Audit trail
      </Typography.Title>
      <Typography.Text type="secondary">
        Every admin action, newest first. Read-only.
      </Typography.Text>
      <div className="flex flex-wrap gap-2">
        <Select<string>
          aria-label="Admin"
          allowClear
          placeholder="Any admin"
          value={filters.actorId}
          onChange={(v) => apply({ actorId: v })}
          style={{ width: 220 }}
          options={(facets.data?.actors ?? []).map((a) => ({
            value: a.userId,
            label: a.email ?? a.fullName ?? a.userId,
          }))}
        />
        <Select<string>
          aria-label="Action"
          allowClear
          showSearch
          placeholder="Any action"
          value={filters.action}
          onChange={(v) => apply({ action: v })}
          style={{ width: 240 }}
          options={(facets.data?.actions ?? []).map((a) => ({ value: a, label: a }))}
        />
        <Input
          aria-label="Subject type"
          placeholder="Subject type (user, project…)"
          defaultValue={filters.subjectType}
          onPressEnter={(e) => apply({ subjectType: e.currentTarget.value.trim() || undefined })}
          onBlur={(e) => apply({ subjectType: e.currentTarget.value.trim() || undefined })}
          style={{ width: 200 }}
        />
        <Input.Search
          aria-label="Subject id"
          placeholder="Subject id"
          allowClear
          defaultValue={filters.subjectId}
          onSearch={(v) => apply({ subjectId: v.trim() || undefined })}
          style={{ width: 240 }}
        />
        {(filters.actorId || filters.action || filters.subjectType || filters.subjectId) && (
          <Button onClick={() => router.replace(PATH)}>Clear filters</Button>
        )}
      </div>
      {list.isError ? (
        <Alert
          type="error"
          showIcon
          title="Could not load the audit trail"
          description={errorText(list.error)}
        />
      ) : (
        <Table<AdminAuditRow>
          rowKey="id"
          columns={columns}
          dataSource={list.data?.items ?? []}
          loading={list.isPending || list.isFetching}
          size="small"
          tableLayout="auto"
          locale={{ emptyText: 'No admin actions match.' }}
          pagination={{
            current: filters.page ?? 1,
            pageSize: ADMIN_AUDIT_PAGE_SIZE,
            total: list.data?.total ?? 0,
            showSizeChanger: false,
            showTotal: (total) => `${total} entr${total === 1 ? 'y' : 'ies'}`,
            onChange: (page) =>
              router.replace(withParams(PATH, params, { page: page > 1 ? page : undefined })),
          }}
        />
      )}
    </Space>
  );
}

export default function AuditPage() {
  return (
    <Suspense>
      <AuditTrail />
    </Suspense>
  );
}
