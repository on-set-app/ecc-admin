'use client';

import {
  EditOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
  StopOutlined,
} from '@ant-design/icons';
import { Button, Popconfirm, Space } from 'antd';
import { useState } from 'react';
import toast from 'react-hot-toast';

import { useUpdateReferralCodeMutation } from '@/api/referrals';
import { errorText } from '@/lib/errors';
import type { AdminReferralCode } from '@/lib/referrals';

import { CodeFormModal } from './CodeFormModal';
import { RevokeCodeModal } from './RevokeCodeModal';

interface CodeActionsProps {
  code: AdminReferralCode;
  size?: 'small' | 'middle';
}

/** Edit · Pause/Resume · Revoke. A revoked code is final: no actions. */
export function CodeActions({ code, size = 'small' }: CodeActionsProps) {
  const update = useUpdateReferralCodeMutation();
  const [editing, setEditing] = useState(false);
  const [revoking, setRevoking] = useState(false);

  if (code.status === 'REVOKED') return null;

  const setStatus = (status: 'ACTIVE' | 'PAUSED') =>
    toast
      .promise(update.mutateAsync({ id: code.id, input: { status } }), {
        loading: status === 'PAUSED' ? 'Pausing…' : 'Resuming…',
        success: status === 'PAUSED' ? `${code.displayCode} paused` : `${code.displayCode} resumed`,
        error: errorText,
      })
      .catch(() => undefined);

  return (
    // Row clicks open the code; presses here must not.
    <Space size={4} wrap onClick={(e) => e.stopPropagation()}>
      <Button size={size} icon={<EditOutlined />} onClick={() => setEditing(true)}>
        Edit
      </Button>
      {code.status === 'ACTIVE' ? (
        <Popconfirm
          title={`Pause ${code.displayCode}?`}
          description="No one can join with it until you resume it."
          okText="Pause"
          onConfirm={() => setStatus('PAUSED')}
        >
          <Button size={size} icon={<PauseCircleOutlined />} loading={update.isPending}>
            Pause
          </Button>
        </Popconfirm>
      ) : (
        <Popconfirm
          title={`Resume ${code.displayCode}?`}
          description="People can join with it again while it has seats and has not ended."
          okText="Resume"
          onConfirm={() => setStatus('ACTIVE')}
        >
          <Button size={size} icon={<PlayCircleOutlined />} loading={update.isPending}>
            Resume
          </Button>
        </Popconfirm>
      )}
      <Button size={size} danger icon={<StopOutlined />} onClick={() => setRevoking(true)}>
        Revoke
      </Button>
      {editing && <CodeFormModal code={code} onClose={() => setEditing(false)} />}
      {revoking && <RevokeCodeModal code={code} onClose={() => setRevoking(false)} />}
    </Space>
  );
}
