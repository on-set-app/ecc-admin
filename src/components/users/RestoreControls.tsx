'use client';

import { UndoOutlined } from '@ant-design/icons';
import { Alert, Button, Popconfirm, Space, Typography } from 'antd';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

import { useRestoreUserMutation } from '@/api/users';
import { errorText } from '@/lib/errors';
import type { AdminUserSummary } from '@/shared';

import { SuspensionNotice } from './SuspensionControls';

interface RestoreControlsProps {
  user: AdminUserSummary;
}

/**
 * Decision H: undo a self-delete within the window. Only the profiles that
 * went down with the account come back, a talent profile returns to public
 * (a moderation hide stays), and old sessions stay revoked, so the person
 * signs in again after a restore. Audited server-side. A suspension from
 * before the delete stays visible here (QA 2026-11-02) and survives the
 * restore.
 */
export function RestoreControls({ user }: RestoreControlsProps) {
  const restore = useRestoreUserMutation();

  if (!user.deletedAt) return null;

  const onRestore = () =>
    toast
      .promise(restore.mutateAsync(user.id), {
        loading: 'Restoring…',
        success: 'Account restored',
        error: errorText,
      })
      .catch(() => undefined);

  return (
    <Space orientation="vertical" size="small" className="w-full" data-testid="restore-controls">
      <SuspensionNotice user={user} />
      <Alert
        type="warning"
        showIcon
        title={`Deleted on ${format(new Date(user.deletedAt), 'd MMM yyyy HH:mm')}`}
        description={
          <Typography.Text type="secondary">
            The account is locked. Restoring brings back the profiles that were deleted with it and
            makes a talent profile public again. A suspension stays in force.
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
