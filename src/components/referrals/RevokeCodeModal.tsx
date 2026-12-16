'use client';

import { Alert, Checkbox, Form, Input, Modal, Typography } from 'antd';
import toast from 'react-hot-toast';

import { useRevokeReferralCodeMutation } from '@/api/referrals';
import { reasonRules } from '@/components/moderation/reasonRules';
import { errorText, isConflict } from '@/lib/errors';
import { normalizeReferralCode, type AdminReferralCode } from '@/lib/referrals';
import { SUSPENSION_REASON_MAX_LENGTH, SUSPENSION_REASON_MIN_LENGTH } from '@/shared';

interface RevokeFormValues {
  reason: string;
  suspendUsers: boolean;
  confirmCode: string;
}

export const REVOKE_EFFECT_COPY =
  'Revoking is permanent: the code stops working at once and cannot be resumed. People who already joined keep their accounts unless you suspend them below.';

/** Typing the code back is the strong confirmation; spacing, case and ONSET- are forgiven. */
export function confirmsCode(typed: string | undefined, code: Pick<AdminReferralCode, 'code'>) {
  return typed !== undefined && typed.trim() !== '' && normalizeReferralCode(typed) === code.code;
}

interface RevokeCodeModalProps {
  code: AdminReferralCode;
  onClose: () => void;
}

export function RevokeCodeModal({ code, onClose }: RevokeCodeModalProps) {
  const revoke = useRevokeReferralCodeMutation();
  const [form] = Form.useForm<RevokeFormValues>();
  const suspendUsers = Form.useWatch('suspendUsers', form) ?? false;
  const typed = Form.useWatch('confirmCode', form);
  const confirmed = confirmsCode(typed, code);

  const onOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values || !confirmsCode(values.confirmCode, code)) return;
    try {
      await revoke.mutateAsync({
        id: code.id,
        input: { suspendUsers: values.suspendUsers, reason: values.reason.trim() },
      });
      toast.success(
        values.suspendUsers
          ? `${code.displayCode} revoked; everyone who joined through it is suspended`
          : `${code.displayCode} revoked`,
      );
      onClose();
    } catch (error: unknown) {
      toast.error(errorText(error));
      // Someone else already revoked it: nothing left to do here.
      if (isConflict(error)) onClose();
    }
  };

  return (
    <Modal
      open
      title={`Revoke ${code.displayCode}?`}
      okText={suspendUsers ? 'Revoke and suspend' : 'Revoke code'}
      okButtonProps={{ danger: true, disabled: !confirmed, loading: revoke.isPending }}
      onOk={onOk}
      onCancel={onClose}
      destroyOnHidden
    >
      <Alert type="warning" showIcon className="!mb-4" title={REVOKE_EFFECT_COPY} />
      <Form
        form={form}
        layout="vertical"
        preserve={false}
        initialValues={{ reason: '', suspendUsers: false, confirmCode: '' }}
      >
        <Form.Item
          name="reason"
          label="Reason (kept in the audit log, and shown to anyone suspended)"
          rules={reasonRules(SUSPENSION_REASON_MIN_LENGTH, SUSPENSION_REASON_MAX_LENGTH)}
        >
          <Input.TextArea rows={3} maxLength={SUSPENSION_REASON_MAX_LENGTH} showCount />
        </Form.Item>
        <Form.Item name="suspendUsers" valuePropName="checked" className="!mb-2">
          <Checkbox>
            Also suspend everyone who joined through it ({code.usesCount}{' '}
            {code.usesCount === 1 ? 'person' : 'people'})
          </Checkbox>
        </Form.Item>
        {suspendUsers && (
          <Alert
            type="error"
            showIcon
            className="!mb-4"
            title="They keep sign-in and read access, every write is refused, and they see the reason with an appeal contact. Each suspension is lifted one by one from the user's page."
          />
        )}
        <Form.Item
          name="confirmCode"
          label={
            <span>
              Type <Typography.Text code>{code.code}</Typography.Text> to confirm
            </span>
          }
        >
          <Input autoComplete="off" className="uppercase" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
