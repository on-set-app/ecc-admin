'use client';

import { UndoOutlined } from '@ant-design/icons';
import { Alert, Button, Popconfirm, Space, Typography } from 'antd';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

import { useRestoreUserMutation } from '@/api/users';
import { ApiError } from '@/lib/api';
import type { AdminUserSummary } from '@/shared';

function errorMessage(e: unknown): string {
  if (e instanceof ApiError && e.status === 409) return e.message;
  return e instanceof ApiError ? e.message : 'Request failed';
}

interface RestoreControlsProps {
  user: AdminUserSummary;
}

/**
 * Decision H: undo a self-delete within the window. Only the profiles that
 * went down with the account come back — a talent profile stays HIDDEN
 * until its owner republishes it, and old sessions stay revoked, so the
 * person signs in again after a restore. Audited server-side.
 */
export function RestoreControls({ user }: RestoreControlsProps) {
  const restore = useRestoreUserMutation();

  if (!user.deletedAt) return null;

  const onRestore = () =>
    toast
      .promise(restore.mutateAsync(user.id), {
        loading: 'Restoring…',
        success: 'Account restored',
        error: errorMessage,
      })
      .catch(() => undefined);

  return (
    <Space orientation="vertical" size="small" className="w-full" data-testid="restore-controls">
      <Alert
        type="warning"
        showIcon
        title={`Deleted on ${format(new Date(user.deletedAt), 'd MMM yyyy HH:mm')}`}
        description={
          <Typography.Text type="secondary">
            The account is locked. Restoring brings back the profiles that were deleted with it — a
            talent profile stays hidden until republished.
          </Typography.Text>
        }
      />
      <Popconfirm
        title="Restore this account?"
        description="Sessions stay revoked — the person signs in again."
        okText="Restore"
        onConfirm={onRestore}
      >
        <Button icon={<UndoOutlined />} loading={restore.isPending}>
          Restore account
        </Button>
      </Popconfirm>
    </Space>
  );
}
