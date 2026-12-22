'use client';

import { CheckOutlined } from '@ant-design/icons';
import {
  Alert,
  Button,
  Drawer,
  Form,
  Input,
  Modal,
  Segmented,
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
  useResolveSupportRequestMutation,
  useSupportRequestQuery,
  useSupportRequestsQuery,
} from '@/api/supportRequests';
import { LinkedSupportRequestError } from '@/components/support/LinkedSupportRequestError';
import { SupportRequestDetails } from '@/components/support/SupportRequestDetails';
import {
  requesterLabel,
  resolverLabel,
  SUPPORT_STATUS_COLORS,
} from '@/components/support/supportLook';
import { Bidi } from '@/components/text/Bidi';
import { formatDateTime } from '@/lib/dates';
import { errorText, isNotFound } from '@/lib/errors';
import { enumLabel } from '@/lib/labels';
import { ROUTES, SUPPORT_REQUEST_LINK_PARAM } from '@/lib/routes';
import { readEnumParam, withParams } from '@/lib/urlFilters';
import {
  SupportRequestStatusValues,
  type AdminSupportRequestView,
  type ResolveSupportRequestInput,
  type SupportRequestStatus,
} from '@/shared';

// UX phase B8: the support inbox. "Contact support" messages from the app,
// oldest first; an admin reads one and resolves it with an internal note.

const PATH = ROUTES.SUPPORT_REQUESTS;
const STATUS_PARAM = 'status';
const DEFAULT_STATUS: SupportRequestStatus = 'OPEN';
const RESOLUTION_NOTE_MAX = 500;
const GONE_MESSAGE = 'This support request no longer exists.';

function SupportInbox() {
  const params = useSearchParams();
  const router = useRouter();
  const status = readEnumParam(params, STATUS_PARAM, SupportRequestStatusValues) ?? DEFAULT_STATUS;
  // An empty ?request= names nothing.
  const linkedId = params.get(SUPPORT_REQUEST_LINK_PARAM) || null;
  /** The row the admin opened; a link's request shows until they pick another. */
  const [picked, setPicked] = useState<AdminSupportRequestView | null>(null);
  /** A link the admin closed: gone at once, before the URL catches up. */
  const [dismissedLink, setDismissedLink] = useState<string | null>(null);
  if (linkedId === null && dismissedLink !== null) setDismissedLink(null);
  const activeLink = linkedId !== dismissedLink ? linkedId : null;
  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolveForm] = Form.useForm<ResolveSupportRequestInput>();
  const submittingRef = useRef(false);

  const list = useSupportRequestsQuery(status);
  const linked = useSupportRequestQuery(activeLink);
  const selected = picked ?? (activeLink ? linked.data : undefined) ?? null;
  const resolve = useResolveSupportRequestMutation();
  const rows = list.data?.pages.flatMap((p) => p.items) ?? [];

  const apply = (changes: Record<string, string | undefined>) =>
    router.replace(withParams(PATH, params, changes));
  const forgetLink = () => {
    if (linkedId === null) return;
    setDismissedLink(linkedId);
    apply({ [SUPPORT_REQUEST_LINK_PARAM]: undefined });
  };
  const close = () => {
    setResolveOpen(false);
    setPicked(null);
    forgetLink();
  };

  const onResolve = async () => {
    if (!selected || submittingRef.current) return;
    submittingRef.current = true;
    try {
      let input: ResolveSupportRequestInput;
      try {
        input = await resolveForm.validateFields();
      } catch {
        return;
      }
      const note = input.note?.trim();
      try {
        await resolve.mutateAsync({ id: selected.id, input: note ? { note } : {} });
        toast.success('Support request resolved');
        close();
      } catch (error: unknown) {
        toast.error(isNotFound(error) ? GONE_MESSAGE : errorText(error));
        if (isNotFound(error)) close();
      }
    } finally {
      submittingRef.current = false;
    }
  };

  const columns: ColumnsType<AdminSupportRequestView> = [
    {
      title: 'Subject',
      key: 'subject',
      minWidth: 220,
      render: (_, r) => (
        <Space orientation="vertical" size={0}>
          <Typography.Text>
            <Bidi>{r.subject}</Bidi>
            {r.flagged && (
              <Tag color="error" className="!ml-2">
                flagged
              </Tag>
            )}
          </Typography.Text>
          <Typography.Text
            type="secondary"
            className="block max-w-md truncate text-xs"
            dir="auto"
            title={r.message}
          >
            {r.message}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: 'From',
      key: 'requester',
      width: 220,
      render: (_, r) => (
        <Space orientation="vertical" size={0}>
          <Bidi>{requesterLabel(r)}</Bidi>
          <Typography.Text type="secondary" className="text-xs">
            {enumLabel(r.requester.role)}
            {r.requester.email ? ` · ${r.requester.email}` : ''}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: 'Sent',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 160,
      responsive: ['lg'],
      render: formatDateTime,
    },
    status === 'RESOLVED'
      ? {
          title: 'Resolved',
          key: 'resolved',
          width: 200,
          render: (_, r) => (
            <Space orientation="vertical" size={0}>
              <span>{formatDateTime(r.resolvedAt)}</span>
              <Typography.Text type="secondary" className="text-xs">
                {resolverLabel(r)}
              </Typography.Text>
            </Space>
          ),
        }
      : {
          title: 'Status',
          dataIndex: 'status',
          key: 'status',
          width: 110,
          render: (s: SupportRequestStatus) => (
            <Tag color={SUPPORT_STATUS_COLORS[s]}>{enumLabel(s)}</Tag>
          ),
        },
  ];

  return (
    <Space orientation="vertical" size="middle" className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Typography.Title level={3} className="!mb-0">
          Support requests
        </Typography.Title>
        <Segmented<SupportRequestStatus>
          aria-label="Status"
          value={status}
          onChange={(next) =>
            apply({
              [STATUS_PARAM]: next === DEFAULT_STATUS ? undefined : next,
              [SUPPORT_REQUEST_LINK_PARAM]: undefined,
            })
          }
          options={SupportRequestStatusValues.map((v) => ({ value: v, label: enumLabel(v) }))}
        />
      </div>
      <Typography.Text type="secondary">
        Messages sent with Contact support in the app, oldest first. The requester is not notified
        when a request is resolved.
      </Typography.Text>
      {activeLink && linked.isError && (
        <LinkedSupportRequestError
          error={linked.error}
          retrying={linked.isFetching}
          onRetry={() => void linked.refetch()}
          onDismiss={forgetLink}
        />
      )}
      {list.isError ? (
        <Alert
          type="error"
          showIcon
          title="Could not load support requests"
          description={errorText(list.error)}
        />
      ) : (
        <Table<AdminSupportRequestView>
          rowKey="id"
          columns={columns}
          dataSource={rows}
          loading={list.isLoading}
          pagination={false}
          size="middle"
          tableLayout="auto"
          locale={{
            emptyText:
              status === 'OPEN' ? 'No open support requests.' : 'No resolved support requests yet.',
          }}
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
        title={selected ? <Bidi>{selected.subject}</Bidi> : ''}
        open={selected !== null}
        onClose={close}
        size="large"
        destroyOnHidden
        extra={
          selected?.status === 'OPEN' && (
            <Button type="primary" icon={<CheckOutlined />} onClick={() => setResolveOpen(true)}>
              Resolve
            </Button>
          )
        }
      >
        {selected && <SupportRequestDetails request={selected} />}
      </Drawer>

      <Modal
        title="Resolve support request"
        open={resolveOpen}
        onCancel={() => setResolveOpen(false)}
        onOk={onResolve}
        okText="Resolve"
        okButtonProps={{ loading: resolve.isPending }}
        destroyOnHidden
      >
        <Typography.Paragraph type="secondary">
          It leaves the open list. The requester is not notified.
        </Typography.Paragraph>
        <Form form={resolveForm} layout="vertical" preserve={false}>
          <Form.Item name="note" label="Note (internal)" rules={[{ max: RESOLUTION_NOTE_MAX }]}>
            <Input.TextArea rows={3} maxLength={RESOLUTION_NOTE_MAX} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

export default function SupportRequestsPage() {
  return (
    <Suspense>
      <SupportInbox />
    </Suspense>
  );
}
