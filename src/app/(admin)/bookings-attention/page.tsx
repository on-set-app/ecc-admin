'use client';

import { CheckOutlined } from '@ant-design/icons';
import { Alert, Button, Form, Input, Modal, Segmented, Space, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import toast from 'react-hot-toast';

import {
  useBookingAttentionQuery,
  useResolveBookingAttentionMutation,
} from '@/api/bookingAttention';
import { formatDateTime } from '@/lib/dates';
import { errorText, isConflict } from '@/lib/errors';
import { enumLabel } from '@/lib/labels';
import { readEnumParam, withParams } from '@/lib/urlFilters';
import {
  ADMIN_BOOKING_ATTENTION_PAGE_SIZE,
  BookingAttentionStateValues,
  type BookingAttentionRow,
  type BookingAttentionState,
} from '@/shared';

const PATH = '/bookings-attention';
const STATE_LABELS: Record<BookingAttentionState, string> = { open: 'Open', resolved: 'Resolved' };

function Party({ party }: { party: BookingAttentionRow['booking']['talent'] }) {
  return (
    <Space orientation="vertical" size={0}>
      <Link href={`/users/${party.userId}`}>{party.name}</Link>
      <Typography.Text type="secondary" className="text-xs">
        {party.phone ?? 'no phone'}
        {party.deletedAt && (
          <Tag color="error" className="!ml-2">
            deleted {formatDateTime(party.deletedAt)}
          </Tag>
        )}
      </Typography.Text>
    </Space>
  );
}

function BookingAttentionQueue() {
  const params = useSearchParams();
  const router = useRouter();
  const state = readEnumParam(params, 'state', BookingAttentionStateValues) ?? 'open';
  const page = Math.max(1, Number(params.get('page') ?? '1') || 1);
  const list = useBookingAttentionQuery(state, page);
  const resolve = useResolveBookingAttentionMutation();
  const [resolving, setResolving] = useState<BookingAttentionRow | null>(null);
  const [form] = Form.useForm<{ note?: string }>();

  const onResolve = async () => {
    if (!resolving) return;
    const { note } = await form.validateFields();
    try {
      await resolve.mutateAsync({
        id: resolving.id,
        input: note?.trim() ? { note: note.trim() } : {},
      });
      toast.success('Marked as handled');
      setResolving(null);
    } catch (error: unknown) {
      toast.error(isConflict(error) ? 'Another admin already handled this.' : errorText(error));
      if (isConflict(error)) setResolving(null);
    }
  };

  const columns: ColumnsType<BookingAttentionRow> = [
    {
      title: 'Booking',
      key: 'booking',
      minWidth: 200,
      render: (_, r) => (
        <Space orientation="vertical" size={0}>
          <Link href={`/projects/${r.booking.projectId}`}>{r.booking.projectTitle}</Link>
          <Typography.Text type="secondary" className="text-xs">
            {r.booking.roleTitle} · {enumLabel(r.booking.status)} ·{' '}
            {r.booking.agreedPayStatus === 'PAID' && r.booking.agreedPayAmountEgp
              ? `${r.booking.agreedPayAmountEgp.toLocaleString('en')} EGP`
              : enumLabel(r.booking.agreedPayStatus)}
          </Typography.Text>
        </Space>
      ),
    },
    { title: 'Talent', key: 'talent', render: (_, r) => <Party party={r.booking.talent} /> },
    {
      title: 'Producer',
      key: 'producer',
      responsive: ['md'],
      render: (_, r) => <Party party={r.booking.producer} />,
    },
    {
      title: 'Shoot',
      key: 'shoot',
      width: 150,
      responsive: ['lg'],
      render: (_, r) => formatDateTime(r.booking.shootStart),
    },
    {
      title: 'Why',
      dataIndex: 'reason',
      key: 'reason',
      width: 140,
      render: (v: string) => <Tag color="warning">{enumLabel(v)}</Tag>,
    },
    {
      title: state === 'open' ? 'Flagged' : 'Handled',
      key: 'when',
      width: 170,
      responsive: ['lg'],
      render: (_, r) =>
        r.resolvedAt ? (
          <Space orientation="vertical" size={0}>
            <span>{formatDateTime(r.resolvedAt)}</span>
            <Typography.Text type="secondary" className="text-xs">
              {r.resolvedBy?.email ?? r.resolvedBy?.userId}
            </Typography.Text>
          </Space>
        ) : (
          formatDateTime(r.createdAt)
        ),
    },
    ...(state === 'open'
      ? [
          {
            title: '',
            key: 'actions',
            width: 130,
            render: (_: unknown, r: BookingAttentionRow) => (
              <Button size="small" icon={<CheckOutlined />} onClick={() => setResolving(r)}>
                Handled
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <Space orientation="vertical" size="middle" className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Typography.Title level={3} className="!mb-0">
          Bookings needing attention
        </Typography.Title>
        <Segmented<BookingAttentionState>
          value={state}
          onChange={(v) =>
            router.replace(
              withParams(PATH, params, { state: v === 'open' ? undefined : v, page: undefined }),
            )
          }
          options={BookingAttentionStateValues.map((v) => ({ value: v, label: STATE_LABELS[v] }))}
        />
      </div>
      <Typography.Text type="secondary">
        Confirmed bookings where the talent or producer deleted their account. Contact the other
        party, sort out the shoot, then mark it handled.
      </Typography.Text>
      {list.isError ? (
        <Alert
          type="error"
          showIcon
          title="Could not load bookings"
          description={errorText(list.error)}
        />
      ) : (
        <Table<BookingAttentionRow>
          rowKey="id"
          columns={columns}
          dataSource={list.data?.items ?? []}
          loading={list.isLoading}
          size="middle"
          tableLayout="auto"
          locale={{
            emptyText: state === 'open' ? 'Nothing needs attention.' : 'Nothing resolved yet.',
          }}
          pagination={{
            current: page,
            pageSize: ADMIN_BOOKING_ATTENTION_PAGE_SIZE,
            total: list.data?.total ?? 0,
            showSizeChanger: false,
            onChange: (next) =>
              router.replace(withParams(PATH, params, { page: next > 1 ? next : undefined })),
          }}
        />
      )}

      <Modal
        title="Mark this booking as handled?"
        open={resolving !== null}
        onCancel={() => setResolving(null)}
        onOk={() => void onResolve().catch(() => undefined)}
        okText="Mark handled"
        okButtonProps={{ loading: resolve.isPending }}
        destroyOnHidden
      >
        <Typography.Paragraph type="secondary">
          It leaves the open queue. The booking itself does not change.
        </Typography.Paragraph>
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item name="note" label="What was done (internal)" rules={[{ max: 500 }]}>
            <Input.TextArea rows={3} maxLength={500} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

export default function BookingsAttentionPage() {
  return (
    <Suspense>
      <BookingAttentionQueue />
    </Suspense>
  );
}
