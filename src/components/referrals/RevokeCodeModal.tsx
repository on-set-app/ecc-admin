'use client';

import { Alert, Checkbox, Form, Input, Modal, Typography } from 'antd';
import toast from 'react-hot-toast';

import { useRevokeReferralCodeMutation } from '@/api/referrals';
import { reasonRules } from '@/components/moderation/reasonRules';
import { errorText, isConflict } from '@/lib/errors';
import {
  normalizeReferralCode,
  type AdminReferralCode,
  type RevokeReferralCodeResult,
} from '@/lib/referrals';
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

const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`;

export function revokeDoneMessage(
  code: Pick<AdminReferralCode, 'displayCode'>,
  suspendUsers: boolean,
  result: Pick<RevokeReferralCodeResult, 'suspended'>,
) {
  return suspendUsers
    ? `${code.displayCode} revoked; ${people(result.suspended)} suspended`
    : `${code.displayCode} revoked`;
}

export function revokePartialMessage(
  code: Pick<AdminReferralCode, 'displayCode'>,
  result: Pick<RevokeReferralCodeResult, 'suspended' | 'remaining'>,
) {
  return `${code.displayCode} revoked; ${people(result.suspended)} suspended and ${people(result.remaining)} not suspended yet (more than one revoke run can handle).`;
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
      const result = await revoke.mutateAsync({
        id: code.id,
        input: { suspendUsers: values.suspendUsers, reason: values.reason.trim() },
      });
      if (values.suspendUsers && result.remaining > 0) {
        toast.error(revokePartialMessage(code, result));
      } else {
        toast.success(revokeDoneMessage(code, values.suspendUsers, result));
      }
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
