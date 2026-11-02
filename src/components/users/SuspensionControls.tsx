'use client';

import { StopOutlined, UndoOutlined } from '@ant-design/icons';
import { Alert, Button, Form, Input, Modal, Popconfirm, Space } from 'antd';
import { format } from 'date-fns';
import { useRef, useState } from 'react';
import toast from 'react-hot-toast';

import { useSuspendUserMutation, useUnsuspendUserMutation } from '@/api/users';
import { reasonRules } from '@/components/moderation/reasonRules';
import { errorText, isConflict } from '@/lib/errors';
import {
  SUSPENSION_REASON_MAX_LENGTH,
  SUSPENSION_REASON_MIN_LENGTH,
  type AdminUserSummary,
  type SuspendUserInput,
} from '@/shared';

const errorMessage = errorText;

interface SuspensionControlsProps {
  user: AdminUserSummary;
}

/** The suspension notice, shown even when the account was later deleted. */
export function SuspensionNotice({ user }: SuspensionControlsProps) {
  if (!user.suspendedAt) return null;
  return (
    <Alert
      type="warning"
      showIcon
      data-testid="suspension-notice"
      title={`Suspended since ${format(new Date(user.suspendedAt), 'd MMM yyyy HH:mm')}`}
      description={user.suspensionReason ?? 'No reason recorded'}
    />
  );
}

/**
 * Suspend / unsuspend for a non-admin account. Confirmed semantics: a
 * suspended account can still sign in and read, cannot write, and sees the
 * reason plus an appeal contact. Both actions are audited server-side.
 */
export function SuspensionControls({ user }: SuspensionControlsProps) {
  const suspend = useSuspendUserMutation();
  const unsuspend = useUnsuspendUserMutation();
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<SuspendUserInput>();
  const submittingRef = useRef(false);

  if (user.role === 'ADMIN') return null;

  const onSuspend = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    try {
      let input: SuspendUserInput;
      try {
        input = await form.validateFields();
      } catch {
        return;
      }
      await toast
        .promise(suspend.mutateAsync({ id: user.id, input: { reason: input.reason.trim() } }), {
          loading: 'Suspending…',
          success: 'Account suspended — writes are now refused',
          error: errorMessage,
        })
        .then(() => setOpen(false))
        // A 409 (already suspended by someone else) must not leave it open.
        .catch((e: unknown) => {
          if (isConflict(e)) setOpen(false);
        });
    } finally {
      submittingRef.current = false;
    }
  };

  const onUnsuspend = () =>
    toast
      .promise(unsuspend.mutateAsync({ id: user.id, input: {} }), {
        loading: 'Lifting suspension…',
        success: 'Suspension lifted',
        error: errorMessage,
      })
      .catch(() => undefined);

  return (
    <Space orientation="vertical" size="small" className="w-full" data-testid="suspension-controls">
      <SuspensionNotice user={user} />
      {user.suspendedAt ? (
        <Popconfirm
          title="Lift the suspension?"
          description="The account can write again immediately."
          okText="Unsuspend"
          onConfirm={onUnsuspend}
        >
          <Button icon={<UndoOutlined />} loading={unsuspend.isPending}>
            Unsuspend
          </Button>
        </Popconfirm>
      ) : (
        <Button danger icon={<StopOutlined />} onClick={() => setOpen(true)}>
          Suspend account
        </Button>
      )}

      <Modal
        title="Suspend account"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={onSuspend}
        okText="Suspend"
        okButtonProps={{ danger: true, loading: suspend.isPending }}
        destroyOnHidden
      >
        <Alert
          type="info"
          showIcon
          className="!mb-4"
          title="They keep sign-in and read access; every write is refused and they see this reason with an appeal contact."
        />
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="reason"
            label="Reason (shown to the user)"
            rules={reasonRules(SUSPENSION_REASON_MIN_LENGTH, SUSPENSION_REASON_MAX_LENGTH)}
          >
            <Input.TextArea rows={4} maxLength={SUSPENSION_REASON_MAX_LENGTH} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
