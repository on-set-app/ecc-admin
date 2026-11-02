'use client';

import { EyeInvisibleOutlined, EyeOutlined } from '@ant-design/icons';
import { Alert, Button, Form, Input, Modal, Popconfirm, Space, Typography } from 'antd';
import { useState } from 'react';
import toast from 'react-hot-toast';

import { useHideContentMutation, useUnhideContentMutation } from '@/api/moderation';
import { formatDateTime } from '@/lib/dates';
import { errorText, isConflict } from '@/lib/errors';
import { MODERATION_REASON_MAX_LENGTH, type HiddenState, type HideableSubjectType } from '@/shared';

import { reasonRules } from './reasonRules';

// =============================================================================
// The reversible takedown (QA 2026-11-02). Hiding states its effect before
// it happens and asks for the reason the owner will read; unhiding is one
// confirm away. A 409 (someone else already changed it) closes the dialog
// and refreshes instead of leaving it stuck.
// =============================================================================

export const HIDE_EFFECT_COPY =
  'Hidden content disappears from search, discovery and public pages. The owner still sees it, ' +
  'marked hidden, with your reason, and is notified. You can unhide it at any time.';

interface VisibilityControlsProps {
  subjectType: HideableSubjectType;
  subjectId: string;
  /** "this project", "this talent profile" — used in the dialog copy. */
  subjectLabel: string;
  hidden: HiddenState;
}

export function VisibilityControls({
  subjectType,
  subjectId,
  subjectLabel,
  hidden,
}: VisibilityControlsProps) {
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<{ reason: string }>();
  const hide = useHideContentMutation();
  const unhide = useUnhideContentMutation();

  const onHide = async () => {
    let reason: string;
    try {
      reason = (await form.validateFields()).reason.trim();
    } catch {
      return;
    }
    try {
      await hide.mutateAsync({ subjectType, subjectId, reason });
      toast.success('Hidden — the owner has been notified');
      setOpen(false);
    } catch (error: unknown) {
      toast.error(isConflict(error) ? 'It was already hidden.' : errorText(error));
      if (isConflict(error)) setOpen(false);
    }
  };

  const onUnhide = async () => {
    try {
      await unhide.mutateAsync({ subjectType, subjectId });
      toast.success('Visible again — the owner has been notified');
    } catch (error: unknown) {
      toast.error(isConflict(error) ? 'It was already visible.' : errorText(error));
    }
  };

  if (hidden.hiddenAt) {
    return (
      <Alert
        type="warning"
        showIcon
        icon={<EyeInvisibleOutlined />}
        data-testid="hidden-alert"
        title={`Hidden since ${formatDateTime(hidden.hiddenAt)}`}
        description={hidden.hiddenReason ?? undefined}
        action={
          <Popconfirm
            title={`Make ${subjectLabel} visible again?`}
            description="It returns to search and public pages; the owner is notified."
            okText="Unhide"
            onConfirm={onUnhide}
          >
            <Button icon={<EyeOutlined />} loading={unhide.isPending}>
              Unhide
            </Button>
          </Popconfirm>
        }
      />
    );
  }

  return (
    <>
      <Button danger icon={<EyeInvisibleOutlined />} onClick={() => setOpen(true)}>
        Hide
      </Button>
      <Modal
        title={`Hide ${subjectLabel}?`}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={onHide}
        okText="Hide"
        okButtonProps={{ danger: true, loading: hide.isPending }}
        destroyOnHidden
      >
        <Space orientation="vertical" className="w-full">
          <Typography.Paragraph>{HIDE_EFFECT_COPY}</Typography.Paragraph>
          <Form form={form} layout="vertical" preserve={false}>
            <Form.Item name="reason" label="Reason (the owner sees this)" rules={reasonRules()}>
              <Input.TextArea rows={3} maxLength={MODERATION_REASON_MAX_LENGTH} showCount />
            </Form.Item>
          </Form>
        </Space>
      </Modal>
    </>
  );
}
