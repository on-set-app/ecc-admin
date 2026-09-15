'use client';

import { CheckOutlined, CloseOutlined } from '@ant-design/icons';
import {
  Alert,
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
import { useRef, useState } from 'react';
import toast from 'react-hot-toast';

import {
  useAdminVerificationsQuery,
  useApproveVerificationMutation,
  useRejectVerificationMutation,
} from '@/api/verifications';
import { DocumentViewer } from '@/components/verifications/DocumentViewer';
import { ApiError } from '@/lib/api';
import {
  VerificationStatusValues,
  type AdminVerificationView,
  type ApproveVerificationInput,
  type RejectVerificationInput,
  type VerificationStatus,
} from '@/shared';

const DEFAULT_STATUS: VerificationStatus = 'PENDING';
const DATE_FMT = 'd MMM yyyy HH:mm';
const STATUS_COLORS: Record<VerificationStatus, string> = {
  PENDING: 'processing',
  APPROVED: 'success',
  REJECTED: 'error',
  EXPIRED: 'default',
};

function applicantLabel(v: AdminVerificationView): string {
  return v.applicant.fullName ?? v.applicant.phone ?? v.applicant.userId;
}

function errorMessage(e: unknown): string {
  if (e instanceof ApiError && e.status === 409) return 'This verification was already decided.';
  return e instanceof ApiError ? e.message : 'Request failed';
}

export default function VerificationsPage() {
  const [status, setStatus] = useState<VerificationStatus>(DEFAULT_STATUS);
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
            {v.applicant.role} · {v.applicant.phone ?? 'no phone'}
          </Typography.Text>
        </Space>
      ),
    },
    { title: 'Kind', dataIndex: 'kind', key: 'kind', width: 190 },
    {
      title: 'Document',
      key: 'doc',
      width: 120,
      render: (_, v) =>
        v.hasDocument || v.documentUrl ? <Tag>present</Tag> : <Tag color="default">none</Tag>,
    },
    {
      title: 'Submitted',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 170,
      render: (d: string) => format(new Date(d), DATE_FMT),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (s: VerificationStatus) => <Tag color={STATUS_COLORS[s]}>{s}</Tag>,
    },
  ];

  const closeAll = () => {
    setDecision(null);
    setSelected(null);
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
          .catch(() => undefined),
    );
  };

  const onReject = () => {
    if (!selected) return;
    const id = selected.id;
    return runDecision(
      () => rejectForm.validateFields(),
      (input) =>
        toast
          .promise(reject.mutateAsync({ id, input }), {
            loading: 'Rejecting…',
            success: 'Verification rejected — the applicant sees the reason',
            error: errorMessage,
          })
          .then(closeAll)
          .catch(() => undefined),
    );
  };

  return (
    <Space orientation="vertical" size="middle" className="w-full">
      <div className="flex items-center justify-between">
        <Typography.Title level={3} className="!mb-0">
          Verifications
        </Typography.Title>
        <Select<VerificationStatus>
          value={status}
          onChange={setStatus}
          style={{ width: 180 }}
          options={VerificationStatusValues.map((s) => ({ value: s, label: s }))}
        />
      </div>
      {list.isError && (
        <Alert
          type="error"
          showIcon
          title="Could not load verifications"
          description={String(list.error)}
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
        title={selected ? `${selected.kind} — ${applicantLabel(selected)}` : ''}
        open={selected !== null}
        onClose={closeAll}
        size="large"
        destroyOnHidden
        extra={
          selected?.status === 'PENDING' && (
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
            <Descriptions size="small" column={1} title="Applicant">
              <Descriptions.Item label="Name">
                {selected.applicant.fullName ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Phone">{selected.applicant.phone ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Role">{selected.applicant.role}</Descriptions.Item>
              <Descriptions.Item label="Submitted">
                {format(new Date(selected.createdAt), DATE_FMT)}
              </Descriptions.Item>
              <Descriptions.Item label="Status">
                <Tag color={STATUS_COLORS[selected.status]}>{selected.status}</Tag>
              </Descriptions.Item>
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
              <Typography.Title level={5}>Document</Typography.Title>
              <DocumentViewer verification={selected} />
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
          <Form.Item
            name="reason"
            label="Reason"
            rules={[
              { required: true, message: 'A reason is required' },
              { min: 2, max: 500, message: '2–500 characters' },
            ]}
          >
            <Input.TextArea rows={4} maxLength={500} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
