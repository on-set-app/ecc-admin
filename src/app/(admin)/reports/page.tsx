'use client';

import { CheckOutlined, EyeOutlined, LinkOutlined } from '@ant-design/icons';
import {
  Alert,
  Button,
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
  useAdminReportQuery,
  useAdminReportsQuery,
  useResolveReportMutation,
  useReviewReportMutation,
} from '@/api/reports';
import { HIDE_EFFECT_COPY } from '@/components/moderation/VisibilityControls';
import { reasonRules } from '@/components/moderation/reasonRules';
import { LinkedReportError } from '@/components/reports/LinkedReportError';
import { ReportDetails } from '@/components/reports/ReportDetails';
import { PRIORITY_COLORS, STATUS_COLORS } from '@/components/reports/reportLook';
import { ReportQueueFilters, ReportQueueParams } from '@/components/reports/ReportQueueFilters';
import { ReportSourceCell } from '@/components/reports/ReportSourceCell';
import { formatDateTime } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { enumLabel } from '@/lib/labels';
import {
  isAlreadyResolved,
  isTerminalReportStatus,
  reportActionErrorMessage,
} from '@/lib/reportErrors';
import { isGeneralReport, reportActionsFor, subjectHref } from '@/lib/reportSubject';
import { REPORT_LINK_PARAM } from '@/lib/routes';
import { ALL_FILTER, readEnumParam, withParams } from '@/lib/urlFilters';
import {
  MODERATION_REASON_MAX_LENGTH,
  ReportPriorityValues,
  ReportSourceValues,
  ReportStatusValues,
  type AdminReportView,
  type ReportPriority,
  type ReportResolutionAction,
  type ReportStatus,
  type ResolveReportInput,
} from '@/shared';

const PATH = '/reports';
const DEFAULT_STATUS: ReportStatus = 'OPEN';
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
/** UX phase B8: a general report has no subject, so Dismiss is its only action. */
const GENERAL_DISMISS_EFFECT =
  'A general concern has no subject to warn or hide, so Dismiss is the only action. The reporter is told the report was reviewed.';

/** The queue's Subject cell: what was reported, or the general concern's own notes. */
function SubjectCell({ report: r }: { report: AdminReportView }) {
  if (isGeneralReport(r)) {
    return (
      <Space orientation="vertical" size={0}>
        <Typography.Text>{enumLabel(r.subjectType)}</Typography.Text>
        {r.notes && (
          <Typography.Text
            type="secondary"
            className="block max-w-xs truncate text-xs"
            title={r.notes}
            data-testid="general-report-notes"
          >
            {r.notes}
          </Typography.Text>
        )}
      </Space>
    );
  }
  return (
    <Space orientation="vertical" size={0}>
      <Typography.Text>
        {r.subject?.title ?? enumLabel(r.subjectType)}
        {r.subject?.hiddenAt && (
          <Tag color="error" className="!ml-2">
            Hidden
          </Tag>
        )}
      </Typography.Text>
      <Typography.Text type="secondary" className="text-xs">
        {enumLabel(r.subjectType)}
        {r.subject && !r.subject.exists && ' · no longer exists'}
      </Typography.Text>
    </Space>
  );
}

function ReportsQueue() {
  const params = useSearchParams();
  const router = useRouter();
  const { STATUS, PRIORITY, SOURCE } = ReportQueueParams;
  const status =
    params.get(STATUS) === ALL_FILTER
      ? undefined
      : (readEnumParam(params, STATUS, ReportStatusValues) ?? DEFAULT_STATUS);
  const priority = readEnumParam(params, PRIORITY, ReportPriorityValues);
  const source = readEnumParam(params, SOURCE, ReportSourceValues);
  // An empty ?report= names nothing.
  const linkedId = params.get(REPORT_LINK_PARAM) || null;
  /** The row the admin opened; a link's report shows until they pick another. */
  const [picked, setPicked] = useState<AdminReportView | null>(null);
  /** A link the admin closed: gone at once, before the URL catches up. */
  const [dismissedLink, setDismissedLink] = useState<string | null>(null);
  // Once the URL has dropped the link, forget the dismissal, so the same link
  // opens again later (Back, or following it a second time).
  if (linkedId === null && dismissedLink !== null) setDismissedLink(null);
  const activeLink = linkedId !== dismissedLink ? linkedId : null;
  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolveForm] = Form.useForm<ResolveReportInput>();
  const action = Form.useWatch('action', resolveForm);
  const submittingRef = useRef(false);
  const list = useAdminReportsQuery({ status, priority, source });
  const linked = useAdminReportQuery(activeLink);
  const selected = picked ?? (activeLink ? linked.data : undefined) ?? null;
  /** UX phase B8: a report about no particular subject; Dismiss is its only action. */
  const general = selected !== null && isGeneralReport(selected);
  const review = useReviewReportMutation();
  const resolve = useResolveReportMutation();

  const rows = list.data?.pages.flatMap((p) => p.items) ?? [];
  const apply = (changes: Record<string, string | undefined>) =>
    router.replace(withParams(PATH, params, changes));
  // A filter change ends a link to one report.
  const applyFilters = (changes: Record<string, string | undefined>) =>
    apply({ ...changes, [REPORT_LINK_PARAM]: undefined });
  const forgetLink = () => {
    if (linkedId === null) return;
    setDismissedLink(linkedId);
    apply({ [REPORT_LINK_PARAM]: undefined });
  };

  const columns: ColumnsType<AdminReportView> = [
    {
      title: 'Priority',
      dataIndex: 'priority',
      key: 'priority',
      width: 100,
      render: (p: ReportPriority) => <Tag color={PRIORITY_COLORS[p]}>{enumLabel(p)}</Tag>,
    },
    { title: 'Reason', dataIndex: 'reason', key: 'reason', width: 190, render: enumLabel },
    // Round 4 set 3: a block can file the report; it carries the block's reason.
    {
      title: 'Source',
      key: 'source',
      width: 190,
      render: (_, r) => <ReportSourceCell report={r} />,
    },
    {
      title: 'Subject',
      key: 'subject',
      minWidth: 180,
      render: (_, r) => <SubjectCell report={r} />,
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
    setPicked(null);
    forgetLink();
  };

  const onMarkReviewing = () => {
    if (!selected) return;
    return toast
      .promise(review.mutateAsync(selected.id), {
        loading: 'Marking…',
        success: 'Marked as reviewing',
        error: reportActionErrorMessage,
      })
      .then((updated) => setPicked({ ...selected, ...updated }))
      .catch(() => undefined);
  };

  /** Re-read the just-resolved report: from a fresh list page, or the link's own read. */
  const refetchSelected = async (id: string) => {
    const refreshed = await list.refetch();
    const fresh =
      refreshed.data?.pages.flatMap((p) => p.items).find((r) => r.id === id) ??
      (id === activeLink ? (await linked.refetch()).data : undefined);
    setPicked(fresh ?? null);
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
          loading: general ? 'Dismissing…' : 'Resolving…',
          success: general
            ? 'Report dismissed — the reporter is notified'
            : 'Report resolved — the reporter is notified',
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
  const actions = selected ? reportActionsFor(selected) : [];
  const hideEffect = general
    ? GENERAL_DISMISS_EFFECT
    : selected?.subjectType === 'MESSAGE' && action === 'RESOLVE_HIDE_SUBJECT'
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
        <ReportQueueFilters
          status={status}
          defaultStatus={DEFAULT_STATUS}
          priority={priority}
          source={source}
          onChange={applyFilters}
        />
      </div>
      {activeLink && linked.isError && (
        <LinkedReportError
          error={linked.error}
          retrying={linked.isFetching}
          onRetry={() => void linked.refetch()}
          onDismiss={forgetLink}
        />
      )}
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
          onRow={(r) => ({ onClick: () => setPicked(r), style: { cursor: 'pointer' } })}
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
                  {general ? 'Dismiss' : 'Resolve'}
                </Button>
              )}
            </Space>
          )
        }
      >
        {selected && <ReportDetails report={selected} />}
      </Drawer>

      <Modal
        title={general ? 'Dismiss report' : 'Resolve report'}
        open={resolveOpen}
        onCancel={() => setResolveOpen(false)}
        onOk={onResolve}
        okText={
          general ? 'Dismiss' : action === 'RESOLVE_HIDE_SUBJECT' ? 'Hide & resolve' : 'Resolve'
        }
        okButtonProps={{ loading: resolve.isPending, danger: action === 'RESOLVE_HIDE_SUBJECT' }}
        destroyOnHidden
      >
        <Form
          form={resolveForm}
          layout="vertical"
          preserve={false}
          // A general report's one action is picked for the admin.
          initialValues={general ? { action: 'DISMISS' } : undefined}
        >
          <Form.Item
            name="action"
            label="Action"
            rules={[{ required: true, message: 'Pick an action' }]}
          >
            <Select
              disabled={general}
              options={actions.map((a) => ({ value: a, label: ACTION_LABELS[a] }))}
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
