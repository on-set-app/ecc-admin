'use client';

import { ArrowLeftOutlined, CheckOutlined, CloseOutlined } from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Form,
  Image,
  Input,
  Modal,
  Popconfirm,
  Row,
  Skeleton,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { format } from 'date-fns';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import toast from 'react-hot-toast';

import {
  useAdminProjectReviewQuery,
  useApproveProjectMutation,
  useRejectProjectMutation,
} from '@/api/projects';
import { SignalsCard } from '@/components/projects/SignalsCard';
import { ApiError } from '@/lib/api';
import type { RejectProjectInput, RoleView } from '@/shared';

const DATE_FMT = 'd MMM yyyy';
const REJECT_REASON_MIN = 2;
const REJECT_REASON_MAX = 500;

const roleColumns: ColumnsType<RoleView> = [
  { title: 'Role', dataIndex: 'title', key: 'title' },
  { title: 'Category', dataIndex: 'category', key: 'category', width: 140 },
  { title: 'Headcount', dataIndex: 'headcount', key: 'headcount', width: 100 },
  {
    title: 'Age',
    key: 'age',
    width: 100,
    render: (_, r) => (r.ageMin || r.ageMax ? `${r.ageMin ?? '?'}–${r.ageMax ?? '?'}` : '—'),
  },
  { title: 'Gender', dataIndex: 'gender', key: 'gender', width: 100 },
  {
    title: 'Pay',
    key: 'pay',
    width: 140,
    render: (_, r) =>
      r.payStatus === 'PAID' && r.payAmountEgp ? `${r.payAmountEgp} EGP` : r.payStatus,
  },
];

function fmtDate(value: string | null | undefined): string {
  return value ? format(new Date(value), DATE_FMT) : '—';
}

function errorMessage(e: unknown): string {
  if (e instanceof ApiError && e.status === 409) return 'This project is no longer pending review.';
  if (e instanceof ApiError) return e.message;
  return 'Request failed';
}

export default function ProjectReviewPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const review = useAdminProjectReviewQuery(id);
  const approve = useApproveProjectMutation();
  const reject = useRejectProjectMutation();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectForm] = Form.useForm<RejectProjectInput>();
  const submittingRef = useRef(false);

  if (review.isLoading) return <Skeleton active paragraph={{ rows: 8 }} />;
  if (review.isError || !review.data) {
    return (
      <Alert
        type="error"
        showIcon
        title="Could not load this project"
        description={String(review.error ?? '')}
        action={<Link href="/projects">Back to queue</Link>}
      />
    );
  }

  const { project, producer, signals } = review.data;
  const pending = project.status === 'PENDING_REVIEW';

  const onApprove = () =>
    toast
      .promise(approve.mutateAsync(project.id), {
        loading: 'Approving…',
        success: 'Project published',
        error: errorMessage,
      })
      .then(() => router.push('/projects'))
      .catch(() => undefined);

  const onReject = async () => {
    // antd's Modal does not catch a rejected onOk; validateFields() rejects on
    // an invalid form, so swallow it here — the field already shows the error.
    // submittingRef closes the double-click window before isPending flips.
    if (submittingRef.current) return;
    submittingRef.current = true;
    try {
      let input: RejectProjectInput;
      try {
        input = await rejectForm.validateFields();
      } catch {
        return;
      }
      await toast
        .promise(reject.mutateAsync({ id: project.id, input }), {
          loading: 'Rejecting…',
          success: 'Project rejected — the producer sees the reason',
          error: errorMessage,
        })
        .then(() => {
          setRejectOpen(false);
          router.push('/projects');
        })
        .catch(() => undefined);
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <Space orientation="vertical" size="middle" className="w-full">
      <Space className="w-full justify-between" align="start">
        <Space orientation="vertical" size={0}>
          <Link href="/projects">
            <ArrowLeftOutlined /> Back to queue
          </Link>
          <Typography.Title level={3} className="!mb-0">
            {project.title}
          </Typography.Title>
          <Space size="small">
            <Tag>{project.status}</Tag>
            <Typography.Text type="secondary">
              {project.type} · {project.city}, {project.governorate} · submitted{' '}
              {fmtDate(project.createdAt)}
            </Typography.Text>
          </Space>
        </Space>
        {pending && (
          <Space>
            <Button danger icon={<CloseOutlined />} onClick={() => setRejectOpen(true)}>
              Reject
            </Button>
            <Popconfirm
              title="Publish this project?"
              description="It becomes visible to talent immediately."
              okText="Approve & publish"
              onConfirm={onApprove}
            >
              <Button type="primary" icon={<CheckOutlined />} loading={approve.isPending}>
                Approve
              </Button>
            </Popconfirm>
          </Space>
        )}
      </Space>

      {project.status === 'REJECTED' && project.rejectionReason && (
        <Alert type="warning" showIcon title="Rejected" description={project.rejectionReason} />
      )}

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Space orientation="vertical" size="middle" className="w-full">
            <Card title="Listing" size="small">
              {project.coverUrl && (
                <Image
                  src={project.coverUrl}
                  alt="Project cover"
                  width={240}
                  className="mb-4 rounded"
                />
              )}
              <Typography.Paragraph style={{ whiteSpace: 'pre-wrap' }}>
                {project.description}
              </Typography.Paragraph>
              <Descriptions size="small" column={2}>
                <Descriptions.Item label="Shoot">
                  {fmtDate(project.shootStart)} → {fmtDate(project.shootEnd)}
                </Descriptions.Item>
                <Descriptions.Item label="Apply by">
                  {fmtDate(project.applyDeadline)}
                </Descriptions.Item>
                <Descriptions.Item label="Address" span={2}>
                  {project.addressLine ?? '—'}
                </Descriptions.Item>
              </Descriptions>
            </Card>
            <Card title={`Roles (${project.roles.length})`} size="small">
              <Table<RoleView>
                rowKey="id"
                size="small"
                pagination={false}
                columns={roleColumns}
                dataSource={project.roles}
                expandable={{
                  expandedRowRender: (r) => (
                    <Typography.Paragraph style={{ whiteSpace: 'pre-wrap' }} className="!mb-0">
                      {r.description || '—'}
                    </Typography.Paragraph>
                  ),
                }}
              />
            </Card>
          </Space>
        </Col>
        <Col xs={24} lg={8}>
          <Space orientation="vertical" size="middle" className="w-full">
            <SignalsCard signals={signals} producer={producer} />
            <Card title="Producer" size="small" data-testid="producer-card">
              <Descriptions size="small" column={1}>
                <Descriptions.Item label="Company">{producer.companyName}</Descriptions.Item>
                <Descriptions.Item label="Type">{producer.companyType}</Descriptions.Item>
                <Descriptions.Item label="Location">
                  {producer.city}, {producer.governorate}
                </Descriptions.Item>
                <Descriptions.Item label="Verified">
                  {producer.verified ? (
                    <Tag color="success">Yes</Tag>
                  ) : (
                    <Tag color="warning">No</Tag>
                  )}
                  {producer.verificationStatus && (
                    <Typography.Text type="secondary">
                      {' '}
                      ({producer.verificationStatus})
                    </Typography.Text>
                  )}
                </Descriptions.Item>
                <Descriptions.Item label="Account">
                  {producer.fullName ?? '—'} · {producer.phone ?? 'no phone'}
                </Descriptions.Item>
                <Descriptions.Item label="Since">
                  {fmtDate(producer.accountCreatedAt)} ({producer.accountAgeDays}d)
                </Descriptions.Item>
                <Descriptions.Item label="Projects">
                  {producer.projectCounts.total} total · {producer.projectCounts.published}{' '}
                  published · {producer.projectCounts.rejected} rejected ·{' '}
                  {producer.projectCounts.pendingReview} pending
                </Descriptions.Item>
              </Descriptions>
            </Card>
          </Space>
        </Col>
      </Row>

      <Modal
        title="Reject project"
        open={rejectOpen}
        onCancel={() => setRejectOpen(false)}
        onOk={onReject}
        okText="Reject"
        okButtonProps={{ danger: true, loading: reject.isPending }}
        destroyOnHidden
      >
        <Typography.Paragraph type="secondary">
          The producer sees this reason and can fix and resubmit. Be specific.
        </Typography.Paragraph>
        <Form form={rejectForm} layout="vertical" preserve={false}>
          <Form.Item
            name="reason"
            label="Reason"
            rules={[
              { required: true, message: 'A reason is required' },
              {
                min: REJECT_REASON_MIN,
                max: REJECT_REASON_MAX,
                message: `${REJECT_REASON_MIN}–${REJECT_REASON_MAX} characters`,
              },
            ]}
          >
            <Input.TextArea rows={4} maxLength={REJECT_REASON_MAX} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
