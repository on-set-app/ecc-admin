'use client';

import { CheckOutlined, EyeOutlined, UserOutlined } from '@ant-design/icons';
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
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import toast from 'react-hot-toast';

import {
  useAdminReportsQuery,
  useResolveReportMutation,
  useReviewReportMutation,
  type ReportFilters,
} from '@/api/reports';
import { resolveReportSubject } from '@/api/users';
import { ApiError } from '@/lib/api';
import {
  isAlreadyResolved,
  isTerminalReportStatus,
  reportActionErrorMessage,
} from '@/lib/reportErrors';
import {
  ReportPriorityValues,
  ReportResolutionActionValues,
  ReportStatusValues,
  type ReportPriority,
  type ReportResolutionAction,
  type ReportStatus,
  type ReportView,
  type ResolveReportInput,
} from '@/shared';

const DATE_FMT = 'd MMM yyyy HH:mm';
const PRIORITY_COLORS: Record<ReportPriority, string> = {
  NORMAL: 'default',
  HIGH: 'warning',
  URGENT: 'error',
};
const STATUS_COLORS: Record<ReportStatus, string> = {
  OPEN: 'processing',
  REVIEWING: 'gold',
  RESOLVED: 'success',
  DISMISSED: 'default',
};
const ACTION_LABELS: Record<ReportResolutionAction, string> = {
  DISMISS: 'Dismiss — no action',
  RESOLVE_WARN: 'Resolve — warn the subject',
  RESOLVE_HIDE_SUBJECT: 'Resolve — hide the subject',
};
export default function ReportsPage() {
  const [filters, setFilters] = useState<ReportFilters>({ status: 'OPEN' });
  const [selected, setSelected] = useState<ReportView | null>(null);
  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolveForm] = Form.useForm<ResolveReportInput>();
  const submittingRef = useRef(false);
  const router = useRouter();
  const [openingSubject, setOpeningSubject] = useState(false);
  const list = useAdminReportsQuery(filters);
  const review = useReviewReportMutation();
  const resolve = useResolveReportMutation();

  const rows = list.data?.pages.flatMap((p) => p.items) ?? [];

  const columns: ColumnsType<ReportView> = [
    {
      title: 'Priority',
      dataIndex: 'priority',
      key: 'priority',
      width: 110,
      render: (p: ReportPriority) => <Tag color={PRIORITY_COLORS[p]}>{p}</Tag>,
    },
    { title: 'Reason', dataIndex: 'reason', key: 'reason', width: 220 },
    {
      title: 'Subject',
      key: 'subject',
      render: (_, r) => (
        <Space orientation="vertical" size={0}>
          <Typography.Text>{r.subjectType}</Typography.Text>
          <Typography.Text type="secondary" className="text-xs" copyable>
            {r.subjectId}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: 'Filed',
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
      render: (s: ReportStatus) => <Tag color={STATUS_COLORS[s]}>{s}</Tag>,
    },
  ];

  const close = () => {
    setResolveOpen(false);
    setSelected(null);
  };

  /** The reported profile in context: resolve the subject to its person page. */
  const onOpenSubject = async () => {
    if (!selected) return;
    setOpeningSubject(true);
    try {
      const person = await resolveReportSubject(selected.subjectType, selected.subjectId);
      router.push(`/users/${person.id}`);
    } catch (e: unknown) {
      toast.error(
        e instanceof ApiError && e.status === 404
          ? 'The reported subject no longer exists.'
          : reportActionErrorMessage(e),
      );
    } finally {
      setOpeningSubject(false);
    }
  };

  const onMarkReviewing = () => {
    if (!selected) return;
    return toast
      .promise(review.mutateAsync(selected.id), {
        loading: 'Marking…',
        success: 'Marked as reviewing',
        error: reportActionErrorMessage,
      })
      .then((updated) => setSelected(updated))
      .catch(() => undefined);
  };

  /** Re-read the just-resolved report from a fresh list page, if it's still there. */
  const refetchSelected = async (id: string) => {
    const refreshed = await list.refetch();
    const fresh = refreshed.data?.pages.flatMap((p) => p.items).find((r) => r.id === id);
    setSelected(fresh ?? null);
  };

  const onResolve = async () => {
    if (!selected || submittingRef.current) return;
    submittingRef.current = true;
    try {
      let input: ResolveReportInput;
      try {
        input = await resolveForm.validateFields();
      } catch {
        return;
      }
      const reportId = selected.id;
      try {
        await toast.promise(resolve.mutateAsync({ id: reportId, input }), {
          loading: 'Resolving…',
          success: 'Report resolved',
          error: reportActionErrorMessage,
        });
        close();
      } catch (error: unknown) {
        // Q1.8 (QA A-01) race: someone else resolved it between load and
        // click. The toast above already named it; refetch so the drawer
        // and queue drop back into sync instead of showing a stale draft.
        if (isAlreadyResolved(error)) {
          setResolveOpen(false);
          await refetchSelected(reportId);
        }
      }
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <Space orientation="vertical" size="middle" className="w-full">
      <div className="flex items-center justify-between">
        <Typography.Title level={3} className="!mb-0">
          Reports
        </Typography.Title>
        <Space>
          <Select<ReportStatus | 'ALL'>
            value={filters.status ?? 'ALL'}
            onChange={(v) => setFilters((f) => ({ ...f, status: v === 'ALL' ? undefined : v }))}
            style={{ width: 150 }}
            options={[
              { value: 'ALL', label: 'All statuses' },
              ...ReportStatusValues.map((s) => ({ value: s, label: s })),
            ]}
          />
          <Select<ReportPriority | 'ALL'>
            value={filters.priority ?? 'ALL'}
            onChange={(v) => setFilters((f) => ({ ...f, priority: v === 'ALL' ? undefined : v }))}
            style={{ width: 150 }}
            options={[
              { value: 'ALL', label: 'All priorities' },
              ...ReportPriorityValues.map((p) => ({ value: p, label: p })),
            ]}
          />
        </Space>
      </div>
      {list.isError && (
        <Alert
          type="error"
          showIcon
          title="Could not load reports"
          description={String(list.error)}
        />
      )}
      <Table<ReportView>
        rowKey="id"
        columns={columns}
        dataSource={rows}
        loading={list.isLoading}
        pagination={false}
        size="middle"
        onRow={(r) => ({ onClick: () => setSelected(r), style: { cursor: 'pointer' } })}
        rowClassName={(r) => (r.flagged ? 'font-semibold' : '')}
      />
      {list.hasNextPage && (
        <Button onClick={() => void list.fetchNextPage()} loading={list.isFetchingNextPage}>
          Load more
        </Button>
      )}

      <Drawer
        title={selected ? `${selected.reason} — ${selected.subjectType}` : ''}
        open={selected !== null}
        onClose={close}
        size="large"
        destroyOnHidden
        extra={
          selected && (
            <Space>
              <Button
                icon={<UserOutlined />}
                onClick={() => void onOpenSubject()}
                loading={openingSubject}
              >
                Open subject
              </Button>
              {selected.status === 'OPEN' && (
                <Button icon={<EyeOutlined />} onClick={onMarkReviewing} loading={review.isPending}>
                  Mark reviewing
                </Button>
              )}
              {!isTerminalReportStatus(selected.status) && (
                <Button
                  type="primary"
                  icon={<CheckOutlined />}
                  onClick={() => setResolveOpen(true)}
                >
                  Resolve
                </Button>
              )}
            </Space>
          )
        }
      >
        {selected && (
          <Space orientation="vertical" size="middle" className="w-full">
            {isTerminalReportStatus(selected.status) && (
              <Alert
                type={selected.status === 'RESOLVED' ? 'success' : 'info'}
                showIcon
                title={`This report is ${selected.status.toLowerCase()} — the decision is final.`}
              />
            )}
            <Descriptions size="small" column={1}>
              <Descriptions.Item label="Priority">
                <Tag color={PRIORITY_COLORS[selected.priority]}>{selected.priority}</Tag>
                {selected.flagged && <Tag color="error">flagged</Tag>}
              </Descriptions.Item>
              <Descriptions.Item label="Status">
                <Tag color={STATUS_COLORS[selected.status]}>{selected.status}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Subject">
                {selected.subjectType} ·{' '}
                <Typography.Text copyable>{selected.subjectId}</Typography.Text>
              </Descriptions.Item>
              <Descriptions.Item label="Reason">{selected.reason}</Descriptions.Item>
              <Descriptions.Item label="Reporter notes">
                <Typography.Paragraph style={{ whiteSpace: 'pre-wrap' }} className="!mb-0">
                  {selected.notes ?? '—'}
                </Typography.Paragraph>
              </Descriptions.Item>
              <Descriptions.Item label="Filed">
                {format(new Date(selected.createdAt), DATE_FMT)}
              </Descriptions.Item>
              {selected.resolvedAt && (
                <Descriptions.Item label="Resolved">
                  {format(new Date(selected.resolvedAt), DATE_FMT)}
                </Descriptions.Item>
              )}
              {selected.resolutionNote && (
                <Descriptions.Item label="Resolution note">
                  {selected.resolutionNote}
                </Descriptions.Item>
              )}
            </Descriptions>
          </Space>
        )}
      </Drawer>

      <Modal
        title="Resolve report"
        open={resolveOpen}
        onCancel={() => setResolveOpen(false)}
        onOk={onResolve}
        okText="Resolve"
        okButtonProps={{ loading: resolve.isPending }}
        destroyOnHidden
      >
        <Form form={resolveForm} layout="vertical" preserve={false}>
          <Form.Item
            name="action"
            label="Action"
            rules={[{ required: true, message: 'Pick an action' }]}
          >
            <Select
              options={ReportResolutionActionValues.map((a) => ({
                value: a,
                label: ACTION_LABELS[a],
              }))}
            />
          </Form.Item>
          <Form.Item name="resolutionNote" label="Note (internal)" rules={[{ max: 500 }]}>
            <Input.TextArea rows={3} maxLength={500} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
