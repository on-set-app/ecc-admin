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
  useInvalidateProject,
  useRejectProjectMutation,
} from '@/api/projects';
import { TalentCategoryTags } from '@/components/categories/TalentCategoryTags';
import { reasonRules } from '@/components/moderation/reasonRules';
import { VisibilityControls } from '@/components/moderation/VisibilityControls';
import { ReReviewCard } from '@/components/projects/ReReviewCard';
import { SignalsCard } from '@/components/projects/SignalsCard';
import { ProducerCaseSummary } from '@/components/verifications/ProducerCase';
import { formatDateTime } from '@/lib/dates';
import { errorText, isConflict } from '@/lib/errors';
import { roleCategories } from '@/lib/categories';
import { enumLabel } from '@/lib/labels';
import { PROJECT_ALREADY_DECIDED_COPY, projectApproveErrorMessage } from '@/lib/projectErrors';
import { formatRoleLook } from '@/lib/roleLook';
import { formatShoot } from '@/lib/shoot';
import type { RejectProjectInput, RoleView } from '@/shared';

const DATE_FMT = 'd MMM yyyy';
const REJECT_REASON_MIN = 2;
const REJECT_REASON_MAX = 500;

const roleColumns: ColumnsType<RoleView> = [
  { title: 'Role', dataIndex: 'title', key: 'title' },
  {
    title: 'Categories',
    key: 'categories',
    width: 200,
    render: (_, r) => <TalentCategoryTags values={roleCategories(r)} />,
  },
  { title: 'Headcount', dataIndex: 'headcount', key: 'headcount', width: 100 },
  {
    title: 'Age',
    key: 'age',
    width: 100,
    render: (_, r) => (r.ageMin || r.ageMax ? `${r.ageMin ?? '?'}–${r.ageMax ?? '?'}` : '—'),
  },
  // Production round 2 (decision 14): optional height / weight ranges.
  { title: 'Look', key: 'look', width: 170, render: (_, r) => formatRoleLook(r) },
  {
    title: 'Gender',
    dataIndex: 'gender',
    key: 'gender',
    width: 100,
    render: (g: string | null) => (g ? enumLabel(g) : 'Any'),
  },
  {
    title: 'Pay',
    key: 'pay',
    width: 140,
    render: (_, r) =>
      r.payStatus === 'PAID' && r.payAmountEgp
        ? `${r.payAmountEgp.toLocaleString('en')} EGP`
        : enumLabel(r.payStatus),
  },
];

function fmtDate(value: string | null | undefined): string {
  return value ? format(new Date(value), DATE_FMT) : '—';
}

// Reject has one 409: another decision landed first. Approve has more — see
// projectApproveErrorMessage.
function rejectErrorMessage(e: unknown): string {
  return isConflict(e) ? PROJECT_ALREADY_DECIDED_COPY : errorText(e);
}

export default function ProjectReviewPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const review = useAdminProjectReviewQuery(id);
  const approve = useApproveProjectMutation();
  const reject = useRejectProjectMutation();
  const invalidate = useInvalidateProject();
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
        description={errorText(review.error)}
        action={<Link href="/projects">Back to queue</Link>}
      />
    );
  }

  const { project, producer, signals, review: reReview, hidden, moderator } = review.data;
  const pending = project.status === 'PENDING_REVIEW';
  // Round 4 set 2: a first publish waits for the producer's business
  // verification (409 PRODUCER_VERIFICATION_REQUIRED otherwise). Re-approving
  // a project that was live before is never gated.
  const verificationGate =
    pending &&
    project.firstPublishedAt === null &&
    producer.verificationSummary.state !== 'APPROVED';

  // QA 2026-11-02: on a 409 (someone else decided first, or the producer is
  // not verified yet) refresh the page so it shows the current state, instead
  // of a stale pending view.
  const onApprove = () =>
    toast
      .promise(approve.mutateAsync(project.id), {
        loading: 'Approving…',
        success: 'Project published — the producer is notified',
        error: projectApproveErrorMessage,
      })
      .then(() => router.push('/projects'))
      .catch((e: unknown) => {
        if (isConflict(e)) void invalidate(project.id);
      });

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
        .promise(reject.mutateAsync({ id: project.id, input: { reason: input.reason.trim() } }), {
          loading: 'Rejecting…',
          success: 'Project rejected — the producer is notified with the reason',
          error: rejectErrorMessage,
        })
        .then(() => {
          setRejectOpen(false);
          router.push('/projects');
        })
        .catch((e: unknown) => {
          // The race must not leave the dialog stuck open on a decided project.
          if (isConflict(e)) {
            setRejectOpen(false);
            void invalidate(project.id);
          }
        });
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
          <Space size="small" wrap>
            <Tag>{enumLabel(project.status)}</Tag>
            {reReview.edited && <Tag color="purple">Edited</Tag>}
            {hidden.hiddenAt && <Tag color="error">Hidden</Tag>}
            <Typography.Text type="secondary">
              {/* A draft may not have a location yet (decision 6). */}
              {enumLabel(project.type)} ·{' '}
              {[project.city, project.governorate].filter(Boolean).join(', ') || 'No location yet'}{' '}
              · created {fmtDate(project.createdAt)}
            </Typography.Text>
          </Space>
          {moderator && project.moderatedAt && (
            <Typography.Text type="secondary" className="text-xs">
              Decided by {moderator.email ?? moderator.userId} on{' '}
              {formatDateTime(project.moderatedAt)}
            </Typography.Text>
          )}
        </Space>
        <Space wrap>
          {!hidden.hiddenAt && (
            <VisibilityControls
              subjectType="PROJECT"
              subjectId={project.id}
              subjectLabel="this project"
              hidden={hidden}
            />
          )}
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
      </Space>

      {hidden.hiddenAt && (
        <VisibilityControls
          subjectType="PROJECT"
          subjectId={project.id}
          subjectLabel="this project"
          hidden={hidden}
        />
      )}
      {reReview.edited && <ReReviewCard review={reReview} />}

      {verificationGate && (
        <Alert
          type="warning"
          showIcon
          data-testid="verification-gate"
          title={`Producer's business verification: ${enumLabel(producer.verificationSummary.state)}`}
          description={
            <>
              This project has never been live, so it can be approved only once the producer&apos;s
              documents are approved. <Link href="/verifications">Open the verification queue</Link>
            </>
          }
        />
      )}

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
                <Descriptions.Item label="Shoot">{formatShoot(project)}</Descriptions.Item>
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
                <Descriptions.Item label="Type">
                  {enumLabel(producer.companyType)}
                </Descriptions.Item>
                <Descriptions.Item label="Entity">
                  {enumLabel(producer.entityType)}
                </Descriptions.Item>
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
                      ({enumLabel(producer.verificationStatus)})
                    </Typography.Text>
                  )}
                </Descriptions.Item>
                <Descriptions.Item label="Business verification">
                  <ProducerCaseSummary
                    entityType={producer.entityType}
                    summary={producer.verificationSummary}
                  />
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
            rules={reasonRules(REJECT_REASON_MIN, REJECT_REASON_MAX)}
          >
            <Input.TextArea rows={4} maxLength={REJECT_REASON_MAX} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
