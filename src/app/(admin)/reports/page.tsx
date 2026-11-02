'use client';

import { CheckOutlined, EyeOutlined, LinkOutlined } from '@ant-design/icons';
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
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useRef, useState } from 'react';
import toast from 'react-hot-toast';

import {
  useAdminReportsQuery,
  useResolveReportMutation,
  useReviewReportMutation,
} from '@/api/reports';
import { HIDE_EFFECT_COPY, VisibilityControls } from '@/components/moderation/VisibilityControls';
import { reasonRules } from '@/components/moderation/reasonRules';
import { formatDateTime } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { enumLabel, enumOptions } from '@/lib/labels';
import {
  isAlreadyResolved,
  isTerminalReportStatus,
  reportActionErrorMessage,
} from '@/lib/reportErrors';
import { subjectHref } from '@/lib/reportSubject';
import { ALL_FILTER, readEnumParam, withParams } from '@/lib/urlFilters';
import {
  MODERATION_REASON_MAX_LENGTH,
  ReportPriorityValues,
  ReportResolutionActionValues,
  ReportStatusValues,
  type AdminReportView,
  type HideableSubjectType,
  type ReportPriority,
  type ReportResolutionAction,
  type ReportStatus,
  type ResolveReportInput,
} from '@/shared';

const PATH = '/reports';
const DEFAULT_STATUS: ReportStatus = 'OPEN';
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
/** What each action does, stated before the admin commits to it. */
const ACTION_EFFECTS: Record<ReportResolutionAction, string> = {
  DISMISS: 'Nothing changes for the subject. The reporter is told the report was reviewed.',
  RESOLVE_WARN:
    'The person behind the subject gets a warning notification with your reason. Their content stays visible.',
  RESOLVE_HIDE_SUBJECT: HIDE_EFFECT_COPY,
};
const MESSAGE_HIDE_EFFECT =
  'The message text is replaced with “[hidden]” for everyone. This cannot be undone; the author is notified.';

const HIDEABLE: readonly string[] = ['PROJECT', 'TALENT_PROFILE', 'PRODUCER_PROFILE'];

function ReportsQueue() {
  const params = useSearchParams();
  const router = useRouter();
  const status =
    params.get('status') === ALL_FILTER
      ? undefined
      : (readEnumParam(params, 'status', ReportStatusValues) ?? DEFAULT_STATUS);
  const priority = readEnumParam(params, 'priority', ReportPriorityValues);
  const [selected, setSelected] = useState<AdminReportView | null>(null);
  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolveForm] = Form.useForm<ResolveReportInput>();
  const action = Form.useWatch('action', resolveForm);
  const submittingRef = useRef(false);
  const list = useAdminReportsQuery({ status, priority });
  const review = useReviewReportMutation();
  const resolve = useResolveReportMutation();

  const rows = list.data?.pages.flatMap((p) => p.items) ?? [];
  const apply = (changes: Record<string, string | undefined>) =>
    router.replace(withParams(PATH, params, changes));

  const columns: ColumnsType<AdminReportView> = [
    {
      title: 'Priority',
      dataIndex: 'priority',
      key: 'priority',
      width: 100,
      render: (p: ReportPriority) => <Tag color={PRIORITY_COLORS[p]}>{enumLabel(p)}</Tag>,
    },
    { title: 'Reason', dataIndex: 'reason', key: 'reason', width: 190, render: enumLabel },
    {
      title: 'Subject',
      key: 'subject',
      minWidth: 180,
      render: (_, r) => (
        <Space orientation="vertical" size={0}>
          <Typography.Text>
            {r.subject.title ?? enumLabel(r.subjectType)}
            {r.subject.hiddenAt && (
              <Tag color="error" className="!ml-2">
                Hidden
              </Tag>
            )}
          </Typography.Text>
          <Typography.Text type="secondary" className="text-xs">
            {enumLabel(r.subjectType)}
            {!r.subject.exists && ' · no longer exists'}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: 'Filed',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 160,
      responsive: ['lg'],
      render: formatDateTime,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (s: ReportStatus) => <Tag color={STATUS_COLORS[s]}>{enumLabel(s)}</Tag>,
    },
  ];

  const close = () => {
    setResolveOpen(false);
    setSelected(null);
  };

  const onMarkReviewing = () => {
    if (!selected) return;
    return toast
      .promise(review.mutateAsync(selected.id), {
        loading: 'Marking…',
        success: 'Marked as reviewing',
        error: reportActionErrorMessage,
      })
      .then((updated) => setSelected({ ...selected, ...updated }))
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
      const body: ResolveReportInput = {
        action: input.action,
        ...(input.resolutionNote?.trim() ? { resolutionNote: input.resolutionNote.trim() } : {}),
        ...(input.action !== 'DISMISS' && input.reason ? { reason: input.reason.trim() } : {}),
      };
      try {
        await toast.promise(resolve.mutateAsync({ id: reportId, input: body }), {
          loading: 'Resolving…',
          success: 'Report resolved — the reporter is notified',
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

  const href = selected ? subjectHref(selected) : null;
  const hideEffect =
    selected?.subjectType === 'MESSAGE' && action === 'RESOLVE_HIDE_SUBJECT'
      ? MESSAGE_HIDE_EFFECT
      : action
        ? ACTION_EFFECTS[action]
        : null;

  return (
    <Space orientation="vertical" size="middle" className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Typography.Title level={3} className="!mb-0">
          Reports
        </Typography.Title>
        <Space wrap>
          <Select<string>
            aria-label="Status"
            value={status ?? ALL_FILTER}
            onChange={(v) => apply({ status: v === DEFAULT_STATUS ? undefined : v })}
            style={{ width: 150 }}
            options={[
              { value: ALL_FILTER, label: 'All statuses' },
              ...enumOptions(ReportStatusValues),
            ]}
          />
          <Select<string>
            aria-label="Priority"
            value={priority ?? ALL_FILTER}
            onChange={(v) => apply({ priority: v === ALL_FILTER ? undefined : v })}
            style={{ width: 150 }}
            options={[
              { value: ALL_FILTER, label: 'All priorities' },
              ...enumOptions(ReportPriorityValues),
            ]}
          />
        </Space>
      </div>
      {list.isError && (
        <Alert
          type="error"
          showIcon
          title="Could not load reports"
          description={errorText(list.error)}
        />
      )}
      {!list.isError && (
        <Table<AdminReportView>
          rowKey="id"
          columns={columns}
          dataSource={rows}
          loading={list.isLoading}
          pagination={false}
          size="middle"
          tableLayout="auto"
          locale={{ emptyText: 'No reports match these filters.' }}
          onRow={(r) => ({ onClick: () => setSelected(r), style: { cursor: 'pointer' } })}
          rowClassName={(r) => (r.flagged ? 'font-semibold' : '')}
        />
      )}
      {list.hasNextPage && (
        <Button onClick={() => void list.fetchNextPage()} loading={list.isFetchingNextPage}>
          Load more
        </Button>
      )}

      <Drawer
        title={selected ? `${enumLabel(selected.reason)} — ${enumLabel(selected.subjectType)}` : ''}
        open={selected !== null}
        onClose={close}
        size="large"
        destroyOnHidden
        extra={
          selected && (
            <Space wrap>
              {href && (
                <Button icon={<LinkOutlined />} onClick={() => router.push(href)}>
                  Open subject
                </Button>
              )}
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
                title={`This report is ${enumLabel(selected.status).toLowerCase()} — the decision is final.`}
              />
            )}
            {!selected.subject.exists && (
              <Alert type="warning" showIcon title="The reported subject no longer exists." />
            )}
            {selected.subject.hiddenAt && HIDEABLE.includes(selected.subjectType) && (
              <VisibilityControls
                subjectType={selected.subjectType as HideableSubjectType}
                subjectId={selected.subjectId}
                subjectLabel="this subject"
                hidden={{
                  hiddenAt: selected.subject.hiddenAt,
                  hiddenReason: null,
                  hiddenBy: null,
                }}
              />
            )}
            <Descriptions size="small" column={1} title="Reported content">
              <Descriptions.Item label="Subject">
                {selected.subject.title ?? enumLabel(selected.subjectType)}
              </Descriptions.Item>
              <Descriptions.Item label="Preview">
                <Typography.Paragraph
                  style={{ whiteSpace: 'pre-wrap' }}
                  className="!mb-0"
                  data-testid="subject-preview"
                >
                  {selected.subject.excerpt ?? '—'}
                </Typography.Paragraph>
              </Descriptions.Item>
            </Descriptions>
            <Descriptions size="small" column={1} title="Report">
              <Descriptions.Item label="Reporter">
                {selected.reporter ? (
                  <Typography.Link
                    onClick={() => router.push(`/users/${selected.reporter?.userId}`)}
                  >
                    {selected.reporter.displayName ?? selected.reporter.userId}
                  </Typography.Link>
                ) : (
                  '—'
                )}
                {selected.reporter && (
                  <Typography.Text type="secondary">
                    {' '}
                    · {enumLabel(selected.reporter.role)}
                    {selected.reporter.phone ? ` · ${selected.reporter.phone}` : ''}
                  </Typography.Text>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Priority">
                <Tag color={PRIORITY_COLORS[selected.priority]}>{enumLabel(selected.priority)}</Tag>
                {selected.flagged && <Tag color="error">flagged</Tag>}
              </Descriptions.Item>
              <Descriptions.Item label="Status">
                <Tag color={STATUS_COLORS[selected.status]}>{enumLabel(selected.status)}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Reason">{enumLabel(selected.reason)}</Descriptions.Item>
              <Descriptions.Item label="Reporter notes">
                <Typography.Paragraph style={{ whiteSpace: 'pre-wrap' }} className="!mb-0">
                  {selected.notes ?? '—'}
                </Typography.Paragraph>
              </Descriptions.Item>
              <Descriptions.Item label="Filed">
                {formatDateTime(selected.createdAt)}
              </Descriptions.Item>
              {selected.resolvedAt && (
                <Descriptions.Item label="Resolved">
                  {formatDateTime(selected.resolvedAt)}
                </Descriptions.Item>
              )}
              {selected.resolutionNote && (
                <Descriptions.Item label="Resolution note">
                  {selected.resolutionNote}
                </Descriptions.Item>
              )}
              <Descriptions.Item label="Subject id">
                <Typography.Text copyable className="text-xs">
                  {selected.subjectId}
                </Typography.Text>
              </Descriptions.Item>
            </Descriptions>
          </Space>
        )}
      </Drawer>

      <Modal
        title="Resolve report"
        open={resolveOpen}
        onCancel={() => setResolveOpen(false)}
        onOk={onResolve}
        okText={action === 'RESOLVE_HIDE_SUBJECT' ? 'Hide & resolve' : 'Resolve'}
        okButtonProps={{ loading: resolve.isPending, danger: action === 'RESOLVE_HIDE_SUBJECT' }}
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
          {hideEffect && (
            <Alert
              type={action === 'DISMISS' ? 'info' : 'warning'}
              showIcon
              className="!mb-4"
              title={hideEffect}
              data-testid="action-effect"
            />
          )}
          {action && action !== 'DISMISS' && (
            <Form.Item name="reason" label="Reason (the subject sees this)" rules={reasonRules()}>
              <Input.TextArea rows={3} maxLength={MODERATION_REASON_MAX_LENGTH} showCount />
            </Form.Item>
          )}
          <Form.Item name="resolutionNote" label="Note (internal)" rules={[{ max: 500 }]}>
            <Input.TextArea rows={2} maxLength={500} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

export default function ReportsPage() {
  return (
    <Suspense>
      <ReportsQueue />
    </Suspense>
  );
}
