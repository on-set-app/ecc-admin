'use client';

import {
  Alert,
  Button,
  Card,
  Form,
  InputNumber,
  Modal,
  Radio,
  Select,
  Space,
  Typography,
} from 'antd';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';

import { useGrantSeatsMutation } from '@/api/referrals';
import { isSearchable, useAdminUsersQuery } from '@/api/users';
import { errorText } from '@/lib/errors';
import { SEAT_GRANT_MAX, SEAT_GRANT_MIN, type SeatGrantInput } from '@/lib/referrals';
import { ADMIN_USER_SEARCH_MIN_LENGTH } from '@/shared';

import { ReferralsTabs } from './ReferralsTabs';

type Target = 'one' | 'all';

interface PickedTalent {
  value: string;
  label: string;
}

interface SeatGrantFormValues {
  target: Target;
  talent?: PickedTalent;
  seats: number;
}

const SEARCH_DEBOUNCE_MS = 300;
/** Below this a pasted string is a search, not an id. */
const MIN_PASTED_ID_LENGTH = 8;
const PICKER_PAGE_SIZE = 10;
const PASTED_PREFIX = 'Use pasted id: ';

export function toSeatGrantInput(values: SeatGrantFormValues): SeatGrantInput {
  return values.target === 'all'
    ? { allTalents: true, seats: values.seats }
    : { userId: values.talent!.value.trim(), seats: values.seats };
}

/** "3 seats" / "1 seat". */
export function seatsNoun(n: number): string {
  return `${n} seat${n === 1 ? '' : 's'}`;
}

export function grantSummary(values: SeatGrantFormValues): { title: string; detail: string } {
  if (values.target === 'all') {
    return {
      title: `Give ${seatsNoun(values.seats)} to every talent?`,
      detail: `Every talent's personal code gets ${seatsNoun(values.seats)} more, on top of the 20-seat cap for earned seats. This reaches every talent account and cannot be undone in one step.`,
    };
  }
  const label = values.talent?.label.replace(PASTED_PREFIX, '') ?? '';
  return {
    title: `Give ${seatsNoun(values.seats)} to ${label}?`,
    detail: `Their personal code gets ${seatsNoun(values.seats)} more, on top of the 20-seat cap for earned seats.`,
  };
}

/** Give seats to one talent or to all talents (§7 POST /seat-grants). */
export function SeatGrantsPage() {
  const grant = useGrantSeatsMutation();
  const [form] = Form.useForm<SeatGrantFormValues>();
  const target = Form.useWatch('target', form) ?? 'one';
  const [confirming, setConfirming] = useState<SeatGrantFormValues | null>(null);

  const onSubmit = async () => {
    const values = await form.validateFields().catch(() => null);
    if (values) setConfirming(values);
  };

  const onConfirm = async () => {
    if (!confirming) return;
    try {
      await grant.mutateAsync(toSeatGrantInput(confirming));
      toast.success(
        confirming.target === 'all'
          ? `Gave ${seatsNoun(confirming.seats)} to every talent`
          : `Gave ${seatsNoun(confirming.seats)}`,
      );
      setConfirming(null);
      form.resetFields();
    } catch (error: unknown) {
      toast.error(errorText(error));
    }
  };

  const summary = confirming ? grantSummary(confirming) : null;

  return (
    <Space orientation="vertical" size="middle" className="w-full">
      <Typography.Title level={3} className="!mb-0">
        Referrals
      </Typography.Title>
      <ReferralsTabs />
      <Card size="small" title="Give seats" className="max-w-2xl">
        <Typography.Paragraph type="secondary">
          Seats let a talent invite more people with their personal code. Granted seats are added to
          the code and are not capped.
        </Typography.Paragraph>
        <Form
          form={form}
          layout="vertical"
          initialValues={{ target: 'one', seats: 1 }}
          aria-label="Give seats"
        >
          <Form.Item name="target" label="To">
            <Radio.Group
              options={[
                { value: 'one', label: 'One talent' },
                { value: 'all', label: 'All talents' },
              ]}
            />
          </Form.Item>
          {target === 'one' && (
            <Form.Item
              name="talent"
              label="Talent"
              extra="Search by phone, email or name, or paste a user id."
              rules={[{ required: true, message: 'Pick a talent' }]}
            >
              <TalentPicker />
            </Form.Item>
          )}
          {target === 'all' && (
            <Alert
              type="warning"
              showIcon
              className="!mb-4"
              title="Every talent account gets these seats."
            />
          )}
          <Form.Item
            name="seats"
            label="Seats"
            rules={[
              { required: true, message: 'How many seats?' },
              {
                type: 'number',
                min: SEAT_GRANT_MIN,
                max: SEAT_GRANT_MAX,
                message: `${SEAT_GRANT_MIN}–${SEAT_GRANT_MAX}`,
              },
            ]}
          >
            <InputNumber
              min={SEAT_GRANT_MIN}
              max={SEAT_GRANT_MAX}
              precision={0}
              className="!w-32"
            />
          </Form.Item>
          <Button type="primary" onClick={onSubmit}>
            Give seats…
          </Button>
        </Form>
      </Card>

      <Modal
        open={confirming !== null}
        title={summary?.title}
        okText="Give seats"
        okButtonProps={{ danger: confirming?.target === 'all', loading: grant.isPending }}
        onOk={onConfirm}
        onCancel={() => setConfirming(null)}
        destroyOnHidden
      >
        <Typography.Paragraph>{summary?.detail}</Typography.Paragraph>
      </Modal>
    </Space>
  );
}

interface TalentPickerProps {
  value?: PickedTalent;
  onChange?: (value: PickedTalent | undefined) => void;
}

/** Search talents through the users endpoint, or take a pasted user id as is. */
function TalentPicker({ value, onChange }: TalentPickerProps) {
  const [typed, setTyped] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQ(typed.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [typed]);

  const users = useAdminUsersQuery({ q, role: 'TALENT', pageSize: PICKER_PAGE_SIZE });
  const found = (users.data?.items ?? []).map((u) => ({
    value: u.id,
    label: `${u.displayName ?? u.fullName ?? u.id}${u.phone ? ` · ${u.phone}` : ''}`,
  }));
  const pasted = typed.trim();
  const options =
    pasted.length >= MIN_PASTED_ID_LENGTH &&
    !/\s/.test(pasted) &&
    !found.some((o) => o.value === pasted)
      ? [...found, { value: pasted, label: `${PASTED_PREFIX}${pasted}` }]
      : found;

  return (
    <Select<PickedTalent>
      aria-label="Talent"
      showSearch={{ filterOption: false, onSearch: setTyped }}
      labelInValue
      allowClear
      value={value}
      onChange={(next) => onChange?.(next ?? undefined)}
      options={options}
      loading={users.isFetching}
      placeholder="Search talents"
      notFoundContent={
        !isSearchable(q)
          ? `Type at least ${ADMIN_USER_SEARCH_MIN_LENGTH} characters`
          : users.isFetching
            ? 'Searching…'
            : 'No talent matches'
      }
    />
  );
}
