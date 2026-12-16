'use client';

import { Alert, Button, Form, Modal } from 'antd';
import type { Rule } from 'antd/es/form';
import { useState } from 'react';

import { Ar } from '@/components/skills/Controls';
import { LabelFields } from '@/components/skills/LabelFields';
import { ApiError } from '@/lib/api';
import {
  accountGroupLabel,
  accountTypeErrorText,
  archivedDuplicate,
  type AccountTypeLocation,
} from '@/lib/producerAccountTypes';
import { changedFields, cleanLabel } from '@/lib/skillTaxonomy';
import { ErrorCodes, type ProducerAccountGroup } from '@/shared';
import {
  producerAccountTypeKeyFromLabel,
  type ProducerAccountTypeItemView,
  type ProducerAccountTypeTaxonomyView,
} from '@/shared/taxonomy/producer-account-types';
import type { LocalizedLabelView } from '@/shared/taxonomy/skill-taxonomy';

import { useAccountTypeAction } from './useAccountTypeAction';

interface FormValues {
  label: LocalizedLabelView;
}

const EN_LABEL_PATH: ['label', 'en'] = ['label', 'en'];

/** A 409 duplicate, shown in the form: what clashes and, if archived, the type to restore. */
interface Clash {
  message: string;
  restore?: AccountTypeLocation;
}

interface AccountTypeFormModalProps {
  view: ProducerAccountTypeTaxonomyView;
  /** The group a new type goes into, or the edited type's group. */
  group: ProducerAccountGroup;
  /** Rename this type; create one at the end of the group when absent. */
  type?: ProducerAccountTypeItemView;
  onClose: () => void;
}

const NEEDS_KEY: Rule = {
  validator: (_, value: string | undefined) =>
    !value || producerAccountTypeKeyFromLabel(value)
      ? Promise.resolve()
      : Promise.reject(new Error('Needs a Latin letter or digit: the key is made from it.')),
};

export function AccountTypeFormModal({ view, group, type, onClose }: AccountTypeFormModalProps) {
  const { run, pending } = useAccountTypeAction(view);
  const [form] = Form.useForm<FormValues>();
  const [clash, setClash] = useState<Clash | null>(null);
  const enLabel = Form.useWatch(EN_LABEL_PATH, form) ?? '';
  const groupName = accountGroupLabel(group);
  const initial: FormValues = { label: type?.label ?? { ar: '', en: '' } };

  /** A duplicate belongs in the form, with a Restore when the clash is archived. */
  const claimDuplicate = (error: unknown): boolean => {
    if (!(error instanceof ApiError) || error.code !== ErrorCodes.PRODUCER_ACCOUNT_TYPE_DUPLICATE) {
      return false;
    }
    setClash({
      message: accountTypeErrorText(error, view),
      restore: archivedDuplicate(error, view),
    });
    return true;
  };

  const onSave = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const label = cleanLabel(values.label);
    setClash(null);

    if (type) {
      const input = changedFields({ label: type.label }, { label });
      if (Object.keys(input).length === 0) return onClose();
      const saved = await run(
        { kind: 'update', typeId: type.id, input },
        { success: `Saved “${label.en}”.`, onError: claimDuplicate },
      );
      if (saved) onClose();
      return;
    }

    const saved = await run(
      { kind: 'create', input: { group, label } },
      { success: `Added “${label.en}” to ${groupName}.`, onError: claimDuplicate },
    );
    if (saved) onClose();
  };

  const restore = async (existing: AccountTypeLocation) => {
    const saved = await run(
      { kind: 'update', typeId: existing.type.id, input: { archived: false } },
      { success: `Restored “${existing.type.label.en}”.` },
    );
    if (saved) onClose();
  };

  const key = type?.key ?? producerAccountTypeKeyFromLabel(enLabel);

  return (
    <Modal
      open
      title={type ? `Rename “${type.label.en}”` : `New type in ${groupName}`}
      okText={type ? 'Save' : 'Add type'}
      onOk={onSave}
      onCancel={onClose}
      okButtonProps={{ loading: pending }}
      destroyOnHidden
    >
      {type && (
        <p className="mb-3 text-secondary">
          Renaming changes what people see. Producers keep the type; the stored key stays.
        </p>
      )}
      <Form form={form} layout="vertical" initialValues={initial} preserve={false}>
        <LabelFields
          name="label"
          noun="label"
          enRules={type ? [] : [NEEDS_KEY]}
          enExtra={
            key ? (
              <span>
                Key <code data-testid="account-type-key">{key}</code>
                {type ? ' — permanent, it does not change with the label.' : ' — permanent.'}
              </span>
            ) : undefined
          }
        />
      </Form>
      {clash && (
        <Alert
          type="warning"
          showIcon
          title={clash.message}
          action={
            clash.restore && (
              <Button
                size="small"
                loading={pending}
                onClick={() => clash.restore && void restore(clash.restore)}
              >
                Restore {clash.restore.type.label.en}
              </Button>
            )
          }
          description={
            clash.restore ? (
              <span>
                <Ar>{clash.restore.type.label.ar}</Ar> ·{' '}
                {accountGroupLabel(clash.restore.group.group)}
              </span>
            ) : undefined
          }
        />
      )}
    </Modal>
  );
}
