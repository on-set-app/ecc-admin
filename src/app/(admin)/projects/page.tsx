'use client';

import { Alert, Select, Space, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

import { useAdminProjectsQuery } from '@/api/projects';
import { ProjectTypeName } from '@/components/projects/ProjectTypeName';
import { formatDateTime } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { enumLabel, enumOptions } from '@/lib/labels';
import { ALL_FILTER, readEnumParam, withParams } from '@/lib/urlFilters';
import {
  HiddenFilterValues,
  ProjectStatusValues,
  type AdminProjectListItem,
  type HiddenFilter,
  type ProjectStatus,
} from '@/shared';

const DEFAULT_STATUS: ProjectStatus = 'PENDING_REVIEW';
const PATH = '/projects';
const HIDDEN_LABELS: Record<NonNullable<HiddenFilter>, string> = {
  true: 'Hidden only',
  false: 'Visible only',
};

// QA 2026-11-02 (768 px): the fixed-width columns used to squeeze Title to
// nothing. Title keeps a minimum; secondary columns drop out on narrow
// screens instead of forcing a sideways scroll.
const columns: ColumnsType<AdminProjectListItem> = [
  {
    title: 'Title',
    dataIndex: 'title',
    key: 'title',
    minWidth: 200,
    render: (title: string, p) => (
      <Space size={4} wrap>
        <Link href={`/projects/${p.id}`}>{title}</Link>
        {p.edited && <Tag color="purple">Edited</Tag>}
        {p.hiddenAt && <Tag color="error">Hidden</Tag>}
      </Space>
    ),
  },
  {
    title: 'Type',
    dataIndex: 'typeKey',
    key: 'type',
    width: 130,
    render: (typeKey: string) => <ProjectTypeName typeKey={typeKey} />,
  },
  {
    title: 'Location',
    key: 'location',
    width: 160,
    responsive: ['xl'],
    render: (_, p) => [p.city, p.governorate].filter(Boolean).join(', '),
  },
  {
    title: 'Roles',
    key: 'roles',
    width: 70,
    responsive: ['lg'],
    render: (_, p) => p.roles.length,
  },
  {
    title: 'Last change',
    dataIndex: 'updatedAt',
    key: 'updatedAt',
    width: 160,
    responsive: ['lg'],
    render: formatDateTime,
  },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    width: 140,
    render: (s: ProjectStatus) => <Tag>{enumLabel(s)}</Tag>,
  },
];

function ProjectsQueue() {
  const params = useSearchParams();
  const router = useRouter();
  const statusParam = params.get('status');
  const status =
    statusParam === ALL_FILTER
      ? undefined
      : (readEnumParam(params, 'status', ProjectStatusValues) ?? DEFAULT_STATUS);
  const hidden = readEnumParam(params, 'hidden', HiddenFilterValues);
  const projects = useAdminProjectsQuery({ status, hidden });

  const apply = (changes: Record<string, string | undefined>) =>
    router.replace(withParams(PATH, params, changes));

  return (
    <Space orientation="vertical" size="middle" className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Typography.Title level={3} className="!mb-0">
          Project review
        </Typography.Title>
        <Space wrap>
          <Select<string>
            aria-label="Status"
            value={status ?? ALL_FILTER}
            onChange={(v) => apply({ status: v === DEFAULT_STATUS ? undefined : v })}
            style={{ width: 180 }}
            options={[
              { value: ALL_FILTER, label: 'All statuses' },
              ...enumOptions(ProjectStatusValues),
            ]}
          />
          <Select<string>
            aria-label="Visibility"
            value={hidden ?? ALL_FILTER}
            onChange={(v) => apply({ hidden: v === ALL_FILTER ? undefined : v })}
            style={{ width: 150 }}
            options={[
              { value: ALL_FILTER, label: 'Any visibility' },
              ...HiddenFilterValues.map((v) => ({ value: v, label: HIDDEN_LABELS[v] })),
            ]}
          />
        </Space>
      </div>
      <Typography.Text type="secondary">
        Oldest first. “Edited” marks a live project sent back to review by a change.
      </Typography.Text>
      {projects.isError && (
        <Alert
          type="error"
          showIcon
          title="Could not load projects"
          description={errorText(projects.error)}
        />
      )}
      {!projects.isError && (
        <Table<AdminProjectListItem>
          rowKey="id"
          columns={columns}
          dataSource={projects.data ?? []}
          loading={projects.isLoading}
          pagination={{ pageSize: 20, showSizeChanger: false }}
          size="middle"
          tableLayout="auto"
          locale={{ emptyText: 'Nothing in this queue.' }}
          onRow={(p) => ({
            onClick: () => router.push(`/projects/${p.id}`),
            style: { cursor: 'pointer' },
          })}
        />
      )}
    </Space>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense>
      <ProjectsQueue />
    </Suspense>
  );
}
