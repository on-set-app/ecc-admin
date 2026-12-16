'use client';

import { Alert, DatePicker, Form, Input, InputNumber, Modal, Typography } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import toast from 'react-hot-toast';

import { useCreateCampaignCodeMutation, useUpdateReferralCodeMutation } from '@/api/referrals';
import { errorText } from '@/lib/errors';
import {
  CAMPAIGN_CODE_MAX_LENGTH,
  campaignCodeProblem,
  endOfDayIso,
  isCodeTaken,
  normalizeReferralCode,
  REFERRAL_MAX_USES_MAX,
  REFERRAL_MAX_USES_MIN,
  REFERRAL_TEXT_MAX_LENGTH,
  referralLink,
  type AdminReferralCode,
  type CreateCampaignCodeInput,
  type UpdateReferralCodeInput,
} from '@/lib/referrals';

export interface CodeFormValues {
  code?: string;
  label?: string;
  partnerName?: string;
  maxUses: number;
  expiresAt?: Dayjs | null;
}

const DEFAULT_CAMPAIGN_SEATS = 100;

/** Create input from the form: blanks are left out so the server picks defaults. */
export function toCreateInput(values: CodeFormValues): CreateCampaignCodeInput {
  const input: CreateCampaignCodeInput = {
    label: (values.label ?? '').trim(),
    maxUses: values.maxUses,
  };
  const code = values.code?.trim();
  if (code) input.code = code.toUpperCase();
  const partner = values.partnerName?.trim();
  if (partner) input.partnerName = partner;
  if (values.expiresAt) input.expiresAt = endOfDayIso(values.expiresAt.toDate());
  return input;
}

function expiryIso(value: Dayjs | null | undefined): string | null {
  return value ? endOfDayIso(value.toDate()) : null;
}

/**
 * Only what changed. Personal codes take maxUses alone (status is changed
 * with Pause / Resume). A cleared partner or end date is sent as null.
 */
export function toUpdateInput(
  code: AdminReferralCode,
  values: CodeFormValues,
): UpdateReferralCodeInput {
  const input: UpdateReferralCodeInput = {};
  if (values.maxUses !== code.maxUses) input.maxUses = values.maxUses;
  if (code.kind === 'PERSONAL') return input;

  const label = (values.label ?? '').trim();
  if (label !== (code.label ?? '')) input.label = label;
  const partner = values.partnerName?.trim() || null;
  if (partner !== code.partnerName) input.partnerName = partner;
  const before = code.expiresAt ? dayjs(code.expiresAt) : null;
  const after = values.expiresAt ?? null;
  const sameDay = before && after ? before.isSame(after, 'day') : before === after;
  if (!sameDay) input.expiresAt = expiryIso(after);
  return input;
}

interface CodeFormModalProps {
  /** Edit this code; create a campaign code when absent. */
  code?: AdminReferralCode;
  onClose: () => void;
  onSaved?: (code: AdminReferralCode) => void;
}

export function CodeFormModal({ code, onClose, onSaved }: CodeFormModalProps) {
  const create = useCreateCampaignCodeMutation();
  const update = useUpdateReferralCodeMutation();
  const [form] = Form.useForm<CodeFormValues>();
  const typedCode = Form.useWatch('code', form);
  const editing = code !== undefined;
  const personal = code?.kind === 'PERSONAL';

  const initial: CodeFormValues = code
    ? {
        label: code.label ?? '',
        partnerName: code.partnerName ?? '',
        maxUses: code.maxUses,
        expiresAt: code.expiresAt ? dayjs(code.expiresAt) : null,
      }
    : { code: '', label: '', partnerName: '', maxUses: DEFAULT_CAMPAIGN_SEATS, expiresAt: null };

  const onOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    try {
      let saved: AdminReferralCode;
      if (code) {
        const input = toUpdateInput(code, values);
        if (Object.keys(input).length === 0) return onClose();
        saved = await update.mutateAsync({ id: code.id, input });
        toast.success(`Saved ${saved.displayCode}`);
      } else {
        saved = await create.mutateAsync(toCreateInput(values));
        toast.success(`Created ${saved.displayCode}`);
      }
      onSaved?.(saved);
      onClose();
    } catch (error: unknown) {
      // A taken code belongs under the code field, not in a toast.
      if (isCodeTaken(error)) {
        form.setFields([
          {
            name: 'code',
            errors: ['That code is already taken. Pick another, or leave it empty.'],
          },
        ]);
        return;
      }
      toast.error(errorText(error));
    }
  };

  const normalized = typedCode?.trim() ? normalizeReferralCode(typedCode) : '';
  const minSeats = Math.max(REFERRAL_MAX_USES_MIN, code?.usesCount ?? 0);

  return (
    <Modal
      open
      title={code ? `Edit ${code.displayCode}` : 'New campaign code'}
      okText={editing ? 'Save' : 'Create code'}
      onOk={onOk}
      onCancel={onClose}
      okButtonProps={{ loading: create.isPending || update.isPending }}
      destroyOnHidden
    >
      {personal && (
        <Alert
          type="info"
          showIcon
          className="!mb-4"
          title="A personal code: only its seats can be changed here."
          description="Seats added here are not capped. Qualified invitees still earn +1 each up to 20."
        />
      )}
      <Form form={form} layout="vertical" initialValues={initial} preserve={false}>
        {!editing && (
          <Form.Item
            name="code"
            label="Code (optional)"
            extra={
              normalized ? (
                <span data-testid="code-preview">
                  Stored as <Typography.Text code>{normalized}</Typography.Text> · link{' '}
                  {referralLink(normalized)}
                </span>
              ) : (
                'Leave empty to generate one. 4–24 letters, digits and “-”, e.g. AUC-THEATRE.'
              )
            }
            rules={[
              {
                validator: (_, value: string | undefined) => {
                  if (!value?.trim()) return Promise.resolve();
                  const problem = campaignCodeProblem(value);
                  return problem ? Promise.reject(new Error(problem)) : Promise.resolve();
                },
              },
            ]}
          >
            <Input
              maxLength={CAMPAIGN_CODE_MAX_LENGTH}
              autoComplete="off"
              className="uppercase"
              placeholder="AUC-THEATRE"
            />
          </Form.Item>
        )}
        {!personal && (
          <>
            <Form.Item
              name="label"
              label="Label"
              extra="For admins: what this code is for."
              rules={[{ required: true, whitespace: true, message: 'A label is required' }]}
            >
              <Input
                maxLength={REFERRAL_TEXT_MAX_LENGTH}
                placeholder="AUC theatre club, spring 2027"
              />
            </Form.Item>
            <Form.Item
              name="partnerName"
              label="Partner name (optional)"
              extra="Shown to people who open the invite, e.g. “Invited by AUC Theatre”."
            >
              <Input maxLength={REFERRAL_TEXT_MAX_LENGTH} />
            </Form.Item>
          </>
        )}
        <Form.Item
          name="maxUses"
          label="Seats"
          extra={
            code ? `${code.usesCount} already used.` : 'How many talents can join with this code.'
          }
          rules={[
            { required: true, message: 'How many seats?' },
            {
              type: 'number',
              min: minSeats,
              max: REFERRAL_MAX_USES_MAX,
              message:
                minSeats > REFERRAL_MAX_USES_MIN
                  ? `At least ${minSeats} (already used) and at most ${REFERRAL_MAX_USES_MAX.toLocaleString('en')}`
                  : `${REFERRAL_MAX_USES_MIN}–${REFERRAL_MAX_USES_MAX.toLocaleString('en')}`,
            },
          ]}
        >
          <InputNumber min={1} max={REFERRAL_MAX_USES_MAX} precision={0} className="!w-40" />
        </Form.Item>
        {!personal && (
          <Form.Item
            name="expiresAt"
            label="End date (optional)"
            extra="The code works through the end of this day."
          >
            <DatePicker
              allowClear
              format="D MMM YYYY"
              disabledDate={(day) => day.isBefore(dayjs(), 'day')}
            />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}
