'use client';

import { CheckOutlined, CloseOutlined } from '@ant-design/icons';
import {
  Alert,
  Avatar,
  Button,
  Descriptions,
  Drawer,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { format } from 'date-fns';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useRef, useState } from 'react';
import toast from 'react-hot-toast';

import {
  useAdminVerificationsQuery,
  useApproveVerificationMutation,
  useRejectVerificationMutation,
} from '@/api/verifications';
import { reasonRules } from '@/components/moderation/reasonRules';
import { DocumentViewer } from '@/components/verifications/DocumentViewer';
import { evidenceLabel } from '@/components/verifications/evidence';
import { formatCalendarDate, formatDateTime } from '@/lib/dates';
import { errorText, isConflict } from '@/lib/errors';
import { enumLabel, enumOptions } from '@/lib/labels';
import { ALL_FILTER, readEnumParam, withParams } from '@/lib/urlFilters';
import {
  isVerificationLinkKind,
  VerificationStatusValues,
  type AdminVerificationView,
  type ApproveVerificationInput,
  type RejectVerificationInput,
  type VerificationStatus,
} from '@/shared';

const DEFAULT_STATUS: VerificationStatus = 'PENDING';
const PATH = '/verifications';
const DATE_FMT = 'd MMM yyyy HH:mm';
const STATUS_COLORS: Record<VerificationStatus, string> = {
  PENDING: 'processing',
  APPROVED: 'success',
  REJECTED: 'error',
  EXPIRED: 'default',
};

function applicantLabel(v: AdminVerificationView): string {
  return v.profile?.displayName ?? v.applicant.fullName ?? v.applicant.phone ?? v.applicant.userId;
}

const ALREADY_DECIDED = 'This verification was already decided — the list is refreshed.';

function errorMessage(e: unknown): string {
  return isConflict(e) ? ALREADY_DECIDED : errorText(e);
}

function VerificationsQueue() {
  const params = useSearchParams();
  const router = useRouter();
  const status =
    params.get('status') === ALL_FILTER
      ? undefined
      : (readEnumParam(params, 'status', VerificationStatusValues) ?? DEFAULT_STATUS);
  const setStatus = (v: string) =>
    router.replace(withParams(PATH, params, { status: v === DEFAULT_STATUS ? undefined : v }));
  const [selected, setSelected] = useState<AdminVerificationView | null>(null);
  const [decision, setDecision] = useState<'approve' | 'reject' | null>(null);
  const [approveForm] = Form.useForm<ApproveVerificationInput>();
  const [rejectForm] = Form.useForm<RejectVerificationInput>();
  const list = useAdminVerificationsQuery(status);
  const approve = useApproveVerificationMutation();
  const reject = useRejectVerificationMutation();
  const submittingRef = useRef(false);

  // antd's Modal does not catch a rejected onOk, and validateFields() rejects
  // on an invalid form — so validate inside a guard that also closes the
  // double-click window before the mutation's isPending flips.
  const runDecision = async <T,>(
    validate: () => Promise<T>,
    run: (input: T) => Promise<unknown>,
  ): Promise<void> => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    try {
      let input: T;
      try {
        input = await validate();
      } catch {
        return;
      }
      await run(input);
    } finally {
      submittingRef.current = false;
    }
  };

  const columns: ColumnsType<AdminVerificationView> = [
    {
      title: 'Applicant',
      key: 'applicant',
      render: (_, v) => (
        <Space orientation="vertical" size={0}>
          <Typography.Text>{applicantLabel(v)}</Typography.Text>
          <Typography.Text type="secondary" className="text-xs">
            {enumLabel(v.applicant.role)} · {v.applicant.phone ?? 'no phone'}
          </Typography.Text>
        </Space>
      ),
    },
    { title: 'Kind', dataIndex: 'kind', key: 'kind', width: 190, render: enumLabel },
    {
      title: 'Evidence',
      key: 'doc',
      width: 120,
      responsive: ['md'],
      render: (_, v) => {
        const evidence = evidenceLabel(v);
        return <Tag color={evidence.present ? 'blue' : 'default'}>{evidence.text}</Tag>;
      },
    },
    {
      title: 'Submitted',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 170,
      responsive: ['lg'],
      render: (d: string) => format(new Date(d), DATE_FMT),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (s: VerificationStatus) => <Tag color={STATUS_COLORS[s]}>{enumLabel(s)}</Tag>,
    },
  ];

  const closeAll = () => {
    setDecision(null);
    setSelected(null);
  };

  // QA 2026-11-02: a 409 means another reviewer decided first. Close the
  // dialog and drawer and refetch, instead of leaving the modal stuck.
  const onDecisionError = (e: unknown) => {
    if (!isConflict(e)) return;
    closeAll();
    void list.refetch();
  };

  const onApprove = () => {
    if (!selected) return;
    const id = selected.id;
    return runDecision(
      () => approveForm.validateFields(),
      (input) =>
        toast
          .promise(approve.mutateAsync({ id, input: input.referenceNumber ? input : {} }), {
            loading: 'Approving…',
            success: 'Verification approved',
            error: errorMessage,
          })
          .then(closeAll)
          .catch(onDecisionError),
    );
  };

  const onReject = () => {
    if (!selected) return;
    const id = selected.id;
    return runDecision(
      () => rejectForm.validateFields(),
      (input) =>
        toast
          .promise(reject.mutateAsync({ id, input: { reason: input.reason.trim() } }), {
            loading: 'Rejecting…',
            success: 'Verification rejected — the applicant sees the reason',
            error: errorMessage,
          })
          .then(closeAll)
          .catch(onDecisionError),
    );
  };

  return (
    <Space orientation="vertical" size="middle" className="w-full">
      <div className="flex items-center justify-between">
        <Typography.Title level={3} className="!mb-0">
          Verifications
        </Typography.Title>
        <Select<string>
          aria-label="Status"
          value={status ?? ALL_FILTER}
          onChange={setStatus}
          style={{ width: 180 }}
          options={[
            { value: ALL_FILTER, label: 'All statuses' },
            ...enumOptions(VerificationStatusValues),
          ]}
        />
      </div>
      <Typography.Text type="secondary">Oldest first.</Typography.Text>
      {list.isError && (
        <Alert
          type="error"
          showIcon
          title="Could not load verifications"
          description={errorText(list.error)}
        />
      )}
      <Table<AdminVerificationView>
        rowKey="id"
        columns={columns}
        dataSource={list.data ?? []}
        loading={list.isLoading}
        pagination={{ pageSize: 20, showSizeChanger: false }}
        size="middle"
        onRow={(v) => ({ onClick: () => setSelected(v), style: { cursor: 'pointer' } })}
      />

      <Drawer
        title={selected ? `${enumLabel(selected.kind)} — ${applicantLabel(selected)}` : ''}
        open={selected !== null}
        onClose={closeAll}
        size="large"
        destroyOnHidden
        extra={
          selected?.status === 'PENDING' &&
          selected.provider !== 'DIDIT' && (
            <Space>
              <Button danger icon={<CloseOutlined />} onClick={() => setDecision('reject')}>
                Reject
              </Button>
              <Button
                type="primary"
                icon={<CheckOutlined />}
                onClick={() => setDecision('approve')}
              >
                Approve
              </Button>
            </Space>
          )
        }
      >
        {selected && (
          <Space orientation="vertical" size="large" className="w-full">
            <ApplicantProfile verification={selected} />
            {selected.provider === 'DIDIT' && (
              <Alert
                type={selected.providerEnvironment === 'sandbox' ? 'warning' : 'info'}
                showIcon
                title={
                  selected.providerEnvironment === 'sandbox'
                    ? 'Didit sandbox — simulated result'
                    : 'Didit camera verification'
                }
                description={`Provider status: ${selected.providerStatus ?? 'Pending'}. Review cases in the Didit console; results sync automatically. Sandbox approvals do not grant a verified identity badge.`}
              />
            )}
            <Descriptions size="small" column={1} title="Applicant">
              <Descriptions.Item label="Legal name">
                {selected.applicant.fullName ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Phone">{selected.applicant.phone ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Role">
                {enumLabel(selected.applicant.role)}
              </Descriptions.Item>
              <Descriptions.Item label="Submitted">
                {format(new Date(selected.createdAt), DATE_FMT)}
              </Descriptions.Item>
              <Descriptions.Item label="Status">
                <Tag color={STATUS_COLORS[selected.status]}>{enumLabel(selected.status)}</Tag>
              </Descriptions.Item>
              {selected.reviewedAt && (
                <Descriptions.Item label="Decided">
                  {formatDateTime(selected.reviewedAt)} by{' '}
                  {selected.provider === 'DIDIT'
                    ? 'Didit'
                    : (selected.reviewer?.email ??
                      selected.reviewer?.fullName ??
                      selected.reviewer?.userId ??
                      'an admin')}
                </Descriptions.Item>
              )}
              {selected.note && <Descriptions.Item label="Note">{selected.note}</Descriptions.Item>}
              {selected.rejectionReason && (
                <Descriptions.Item label="Rejection reason">
                  {selected.rejectionReason}
                </Descriptions.Item>
              )}
              {selected.referenceNumber && (
                <Descriptions.Item label="Reference #">
                  {selected.referenceNumber}
                </Descriptions.Item>
              )}
            </Descriptions>
            <div>
              <Typography.Title level={5}>
                {isVerificationLinkKind(selected.kind) ? 'Link' : 'Document'}
              </Typography.Title>
              {selected.provider === 'DIDIT' ? (
                <Typography.Text type="secondary">
                  Documents and selfies are processed by Didit. ON-SET stores the result only.
                </Typography.Text>
              ) : (
                <DocumentViewer verification={selected} />
              )}
            </div>
          </Space>
        )}
      </Drawer>

      <Modal
        title="Approve verification"
        open={decision === 'approve'}
        onCancel={() => setDecision(null)}
        onOk={onApprove}
        okText="Approve"
        okButtonProps={{ loading: approve.isPending }}
        destroyOnHidden
      >
        <Form form={approveForm} layout="vertical" preserve={false}>
          <Form.Item
            name="referenceNumber"
            label="Reference number (optional)"
            extra="Licence / registry number as it should appear on the profile."
            rules={[{ max: 120 }]}
          >
            <Input />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Reject verification"
        open={decision === 'reject'}
        onCancel={() => setDecision(null)}
        onOk={onReject}
        okText="Reject"
        okButtonProps={{ danger: true, loading: reject.isPending }}
        destroyOnHidden
      >
        <Typography.Paragraph type="secondary">
          The document is destroyed on decision; the applicant must recapture. Be specific enough to
          act on blind.
        </Typography.Paragraph>
        <Form form={rejectForm} layout="vertical" preserve={false}>
          <Form.Item name="reason" label="Reason" rules={reasonRules()}>
            <Input.TextArea rows={4} maxLength={500} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** Who the document should match: the profile's name, photo and DOB. */
function ApplicantProfile({ verification }: { verification: AdminVerificationView }) {
  const profile = verification.profile;
  if (!profile) {
    return (
      <Alert type="warning" showIcon title="This account has no profile to compare against." />
    );
  }
  return (
    <Space align="start" size="middle" data-testid="applicant-profile">
      <Avatar shape="square" size={72} src={profile.photoUrl ?? undefined}>
        {profile.displayName.charAt(0)}
      </Avatar>
      <Space orientation="vertical" size={0}>
        <Typography.Text strong>{profile.displayName}</Typography.Text>
        {profile.kind === 'TALENT' && (
          <Typography.Text type="secondary">Born {formatCalendarDate(profile.dob)}</Typography.Text>
        )}
        <Link href={`/users/${verification.applicant.userId}`}>Open profile</Link>
      </Space>
    </Space>
  );
}

export default function VerificationsPage() {
  return (
    <Suspense>
      <VerificationsQueue />
    </Suspense>
  );
}
