'use client';

import { Alert, Select, Space, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { format } from 'date-fns';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { useAdminProjectsQuery } from '@/api/projects';
import { ProjectStatusValues, type ProjectStatus, type ProjectView } from '@/shared';

const DEFAULT_STATUS: ProjectStatus = 'PENDING_REVIEW';

const columns: ColumnsType<ProjectView> = [
  {
    title: 'Title',
    dataIndex: 'title',
    key: 'title',
    ellipsis: true,
    render: (title: string, p) => <Link href={`/projects/${p.id}`}>{title}</Link>,
  },
  { title: 'Type', dataIndex: 'type', key: 'type', width: 140 },
  {
    title: 'Location',
    key: 'location',
    width: 180,
    render: (_, p) => [p.city, p.governorate].filter(Boolean).join(', '),
  },
  { title: 'Roles', key: 'roles', width: 80, render: (_, p) => p.roles.length },
  {
    title: 'Submitted',
    dataIndex: 'createdAt',
    key: 'createdAt',
    width: 160,
    render: (v: string) => format(new Date(v), 'd MMM yyyy HH:mm'),
  },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    width: 150,
    render: (s: ProjectStatus) => <Tag>{s}</Tag>,
  },
];

export default function ProjectsPage() {
  const [status, setStatus] = useState<ProjectStatus>(DEFAULT_STATUS);
  const projects = useAdminProjectsQuery(status);
  const router = useRouter();

  return (
    <Space orientation="vertical" size="middle" className="w-full">
      <div className="flex items-center justify-between">
        <Typography.Title level={3} className="!mb-0">
          Project review
        </Typography.Title>
        <Select<ProjectStatus>
          value={status}
          onChange={setStatus}
          style={{ width: 200 }}
          options={ProjectStatusValues.map((s) => ({ value: s, label: s }))}
        />
      </div>
      {projects.isError && (
        <Alert
          type="error"
          showIcon
          title="Could not load projects"
          description={String(projects.error)}
        />
      )}
      <Table<ProjectView>
        rowKey="id"
        columns={columns}
        dataSource={projects.data ?? []}
        loading={projects.isLoading}
        pagination={{ pageSize: 20, showSizeChanger: false }}
        size="middle"
        onRow={(p) => ({
          onClick: () => router.push(`/projects/${p.id}`),
          style: { cursor: 'pointer' },
        })}
      />
    </Space>
  );
}
