'use client';

import { ArrowLeftOutlined } from '@ant-design/icons';
import {
  Alert,
  Card,
  Col,
  Descriptions,
  Row,
  Skeleton,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { format } from 'date-fns';
import Link from 'next/link';
import { useParams } from 'next/navigation';

import { useAdminUserDetailQuery } from '@/api/users';
import { VisibilityControls } from '@/components/moderation/VisibilityControls';
import { UserReferralsCard } from '@/components/referrals/UserReferralsCard';
import { MediaGallery } from '@/components/users/MediaGallery';
import { RestoreControls } from '@/components/users/RestoreControls';
import { SuspensionControls } from '@/components/users/SuspensionControls';
import { formatCalendarDate } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { enumLabel } from '@/lib/labels';
import type {
  AdminUserApplicationRow,
  AdminUserBookingRow,
  ProjectView,
  ReportView,
  VerificationView,
} from '@/shared';

const DATE_FMT = 'd MMM yyyy HH:mm';
const fmt = (d: string | null | undefined) => (d ? format(new Date(d), DATE_FMT) : '—');
const enumTag = (v: string) => <Tag>{enumLabel(v)}</Tag>;

const reportColumns: ColumnsType<ReportView> = [
  { title: 'Reason', dataIndex: 'reason', key: 'reason', render: enumLabel },
  {
    title: 'Subject',
    key: 'subject',
    render: (_, r) => `${enumLabel(r.subjectType)} · ${r.subjectId}`,
  },
  {
    title: 'Priority',
    dataIndex: 'priority',
    key: 'priority',
    width: 100,
    render: enumTag,
  },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    width: 110,
    render: enumTag,
  },
  { title: 'Filed', dataIndex: 'createdAt', key: 'createdAt', width: 160, render: fmt },
];
const verificationColumns: ColumnsType<VerificationView> = [
  { title: 'Kind', dataIndex: 'kind', key: 'kind', render: enumLabel },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    width: 110,
    render: enumTag,
  },
  { title: 'Submitted', dataIndex: 'createdAt', key: 'createdAt', width: 160, render: fmt },
  { title: 'Reviewed', dataIndex: 'reviewedAt', key: 'reviewedAt', width: 160, render: fmt },
  {
    title: 'Reason',
    dataIndex: 'rejectionReason',
    key: 'rejectionReason',
    render: (r) => r ?? '—',
  },
];
const projectColumns: ColumnsType<ProjectView> = [
  {
    title: 'Title',
    dataIndex: 'title',
    key: 'title',
    render: (t: string, p) => <Link href={`/projects/${p.id}`}>{t}</Link>,
  },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    width: 140,
    render: enumTag,
  },
  { title: 'Roles', key: 'roles', width: 80, render: (_, p) => p.roles.length },
  { title: 'Created', dataIndex: 'createdAt', key: 'createdAt', width: 160, render: fmt },
];
const applicationColumns: ColumnsType<AdminUserApplicationRow> = [
  {
    title: 'Project',
    key: 'project',
    render: (_, a) => <Link href={`/projects/${a.projectId}`}>{a.projectTitle}</Link>,
  },
  { title: 'Role', dataIndex: 'roleTitle', key: 'roleTitle' },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    width: 140,
    render: enumTag,
  },
  { title: 'Applied', dataIndex: 'createdAt', key: 'createdAt', width: 160, render: fmt },
];
const bookingColumns: ColumnsType<AdminUserBookingRow> = [
  {
    title: 'Project',
    key: 'project',
    render: (_, b) => <Link href={`/projects/${b.projectId}`}>{b.projectTitle}</Link>,
  },
  { title: 'Role', dataIndex: 'roleTitle', key: 'roleTitle' },
  { title: 'Counterpart', dataIndex: 'counterpart', key: 'counterpart' },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    width: 140,
    render: enumTag,
  },
  { title: 'Issued', dataIndex: 'issuedAt', key: 'issuedAt', width: 160, render: fmt },
];

export default function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const detail = useAdminUserDetailQuery(id);

  if (detail.isLoading) return <Skeleton active paragraph={{ rows: 8 }} />;
  if (detail.isError || !detail.data) {
    return (
      <Alert
        type="error"
        showIcon
        title="Could not load this user"
        description={errorText(detail.error)}
        action={<Link href="/users">Back to search</Link>}
      />
    );
  }

  const { user, talentProfile, producerProfile, media, latestVerificationStatus, counts, recent } =
    detail.data;
  const name = user.displayName ?? user.fullName ?? user.id;

  return (
    <Space orientation="vertical" size="middle" className="w-full">
      <Space className="w-full justify-between" align="start">
        <Space orientation="vertical" size={0}>
          <Link href="/users">
            <ArrowLeftOutlined /> Back to search
          </Link>
          <Typography.Title level={3} className="!mb-0" data-testid="user-name">
            {name}
          </Typography.Title>
          <Space size="small">
            <Tag>{enumLabel(user.role)}</Tag>
            {user.verified ? <Tag color="success">verified</Tag> : <Tag>unverified</Tag>}
            {user.deletedAt && <Tag color="error">deleted {fmt(user.deletedAt)}</Tag>}
            {user.suspendedAt && <Tag color="warning">suspended</Tag>}
            {(talentProfile?.hiddenAt || producerProfile?.hiddenAt) && (
              <Tag color="error">profile hidden</Tag>
            )}
          </Space>
        </Space>
        {user.deletedAt ? <RestoreControls user={user} /> : <SuspensionControls user={user} />}
      </Space>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <Card title="Identity" size="small" data-testid="identity-card">
            <Descriptions size="small" column={1}>
              <Descriptions.Item label="User id">
                <Typography.Text copyable>{user.id}</Typography.Text>
              </Descriptions.Item>
              <Descriptions.Item label="Legal name">{user.fullName ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Phone">{user.phone ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Email">{user.email ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Joined">{fmt(user.createdAt)}</Descriptions.Item>
              <Descriptions.Item label="Latest verification">
                {latestVerificationStatus ? enumLabel(latestVerificationStatus) : 'none'}
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>
        <Col xs={24} lg={14}>
          <Card
            title={
              talentProfile ? 'Talent profile' : producerProfile ? 'Producer profile' : 'Profile'
            }
            size="small"
            extra={
              talentProfile && !talentProfile.hiddenAt ? (
                <VisibilityControls
                  subjectType="TALENT_PROFILE"
                  subjectId={talentProfile.id}
                  subjectLabel="this talent profile"
                  hidden={talentProfile}
                />
              ) : producerProfile && !producerProfile.hiddenAt ? (
                <VisibilityControls
                  subjectType="PRODUCER_PROFILE"
                  subjectId={producerProfile.id}
                  subjectLabel="this producer profile"
                  hidden={producerProfile}
                />
              ) : null
            }
          >
            {talentProfile?.hiddenAt && (
              <div className="mb-3">
                <VisibilityControls
                  subjectType="TALENT_PROFILE"
                  subjectId={talentProfile.id}
                  subjectLabel="this talent profile"
                  hidden={talentProfile}
                />
              </div>
            )}
            {producerProfile?.hiddenAt && (
              <div className="mb-3">
                <VisibilityControls
                  subjectType="PRODUCER_PROFILE"
                  subjectId={producerProfile.id}
                  subjectLabel="this producer profile"
                  hidden={producerProfile}
                />
              </div>
            )}
            {talentProfile && (
              <Descriptions size="small" column={2}>
                <Descriptions.Item label="Display name">
                  {talentProfile.displayName}
                </Descriptions.Item>
                <Descriptions.Item label="Stage name">
                  {talentProfile.stageName ?? '—'}
                </Descriptions.Item>
                <Descriptions.Item label="Location">
                  {talentProfile.city}, {talentProfile.governorate}
                </Descriptions.Item>
                <Descriptions.Item label="Born">
                  {formatCalendarDate(talentProfile.dob)}
                </Descriptions.Item>
                <Descriptions.Item label="Visibility">
                  {enumLabel(talentProfile.visibility)}
                </Descriptions.Item>
                <Descriptions.Item label="Categories" span={2}>
                  {talentProfile.categories.map((c) => (
                    <Tag key={c}>{enumLabel(c)}</Tag>
                  ))}
                </Descriptions.Item>
              </Descriptions>
            )}
            {producerProfile && (
              <Descriptions size="small" column={2}>
                <Descriptions.Item label="Company">{producerProfile.companyName}</Descriptions.Item>
                <Descriptions.Item label="Type">
                  {enumLabel(producerProfile.companyType)}
                </Descriptions.Item>
                <Descriptions.Item label="Location">
                  {producerProfile.city}, {producerProfile.governorate}
                </Descriptions.Item>
                <Descriptions.Item label="Can search talent">
                  {producerProfile.canSearchTalent ? 'yes' : 'no'}
                </Descriptions.Item>
                <Descriptions.Item label="First approval">
                  {fmt(producerProfile.firstProjectApprovedAt)}
                </Descriptions.Item>
                <Descriptions.Item label="Rating">
                  {producerProfile.ratingAvg ?? '—'} ({producerProfile.ratingCount})
                </Descriptions.Item>
              </Descriptions>
            )}
            {!talentProfile && !producerProfile && (
              <Typography.Text type="secondary">No profile on this account.</Typography.Text>
            )}
          </Card>
        </Col>
      </Row>

      {talentProfile && <MediaGallery assets={media} />}

      {user.role === 'TALENT' && <UserReferralsCard userId={user.id} />}

      <Row gutter={[16, 16]}>
        {(
          [
            ['Projects', counts.projects],
            ['Applications', counts.applications],
            ['Bookings', counts.bookings],
            ['Ratings received', counts.ratingsReceived],
            ['Reports filed', counts.reportsFiled],
            ['Reports received', counts.reportsReceived],
          ] as const
        ).map(([label, value]) => (
          <Col xs={12} md={8} lg={4} key={label}>
            <Card size="small">
              <Statistic title={label} value={value} />
            </Card>
          </Col>
        ))}
      </Row>

      <Card size="small">
        <Tabs
          items={[
            {
              key: 'reportsReceived',
              label: `Reports received (${recent.reportsReceived.length})`,
              children: (
                <Table
                  rowKey="id"
                  size="small"
                  pagination={false}
                  columns={reportColumns}
                  dataSource={recent.reportsReceived}
                />
              ),
            },
            {
              key: 'reportsFiled',
              label: `Reports filed (${recent.reportsFiled.length})`,
              children: (
                <Table
                  rowKey="id"
                  size="small"
                  pagination={false}
                  columns={reportColumns}
                  dataSource={recent.reportsFiled}
                />
              ),
            },
            {
              key: 'verifications',
              label: `Verifications (${recent.verifications.length})`,
              children: (
                <Table
                  rowKey="id"
                  size="small"
                  pagination={false}
                  columns={verificationColumns}
                  dataSource={recent.verifications}
                />
              ),
            },
            ...(producerProfile
              ? [
                  {
                    key: 'projects',
                    label: `Projects (${recent.projects.length})`,
                    children: (
                      <Table
                        rowKey="id"
                        size="small"
                        pagination={false}
                        columns={projectColumns}
                        dataSource={recent.projects}
                      />
                    ),
                  },
                ]
              : []),
            ...(talentProfile
              ? [
                  {
                    key: 'applications',
                    label: `Applications (${recent.applications.length})`,
                    children: (
                      <Table
                        rowKey="id"
                        size="small"
                        pagination={false}
                        columns={applicationColumns}
                        dataSource={recent.applications}
                      />
                    ),
                  },
                ]
              : []),
            {
              key: 'bookings',
              label: `Bookings (${recent.bookings.length})`,
              children: (
                <Table
                  rowKey="id"
                  size="small"
                  pagination={false}
                  columns={bookingColumns}
                  dataSource={recent.bookings}
                />
              ),
            },
          ]}
        />
      </Card>
    </Space>
  );
}
