'use client';

import { Alert, Button, Card, Form, Input, Modal, Skeleton, Space, Switch, Typography } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';

import { useReferralSettingsQuery, useUpdateReferralSettingsMutation } from '@/api/referrals';
import { errorText } from '@/lib/errors';
import {
  REFERRAL_PAUSED_MESSAGE_MAX_LENGTH,
  settingsEffects,
  settingsPatch,
  toPausedMessage,
  type LocalizedMessage,
  type ReferralSettings,
  type SettingsEffect,
} from '@/lib/referrals';

import { ReferralsTabs } from './ReferralsTabs';

interface SettingsFormValues {
  talentReferralRequired: boolean;
  referralsPaused: boolean;
  message: Partial<LocalizedMessage>;
}

function toFormValues(settings: ReferralSettings): SettingsFormValues {
  return {
    talentReferralRequired: settings.talentReferralRequired,
    referralsPaused: settings.referralsPaused,
    message: settings.referralsPausedMessage ?? { en: '', ar: '' },
  };
}

function fromFormValues(values: SettingsFormValues): ReferralSettings {
  return {
    talentReferralRequired: values.talentReferralRequired,
    referralsPaused: values.referralsPaused,
    referralsPausedMessage: toPausedMessage(values.message),
  };
}

export const SETTINGS_SAVED_COPY = 'Referral settings saved';

/**
 * The server switch (§2). Off by default; the owner turns the gate on once the
 * app build with the referral field is out. Turning the gate on, or pausing,
 * is confirmed with its effect spelled out before anything is sent.
 */
export function ReferralSettingsPage() {
  const settings = useReferralSettingsQuery();
  const update = useUpdateReferralSettingsMutation();
  const [form] = Form.useForm<SettingsFormValues>();
  const [pending, setPending] = useState<{
    next: ReferralSettings;
    effects: SettingsEffect[];
  } | null>(null);
  const paused = Form.useWatch('referralsPaused', form);
  const values = Form.useWatch([], form);

  const initial = useMemo(
    () => (settings.data ? toFormValues(settings.data) : undefined),
    [settings.data],
  );
  useEffect(() => {
    if (initial) form.setFieldsValue(initial);
  }, [form, initial]);

  if (settings.isPending) return <Skeleton active paragraph={{ rows: 6 }} />;
  if (settings.isError || !settings.data) {
    return (
      <Space orientation="vertical" size="middle" className="w-full">
        <Header />
        <Alert
          type="error"
          showIcon
          title="Could not load referral settings"
          description={errorText(settings.error)}
        />
      </Space>
    );
  }

  const current = settings.data;
  const dirty =
    values !== undefined &&
    Object.keys(settingsPatch(current, fromFormValues({ ...toFormValues(current), ...values })))
      .length > 0;

  const save = async (next: ReferralSettings) => {
    const patch = settingsPatch(current, next);
    if (Object.keys(patch).length === 0) return;
    try {
      await update.mutateAsync(patch);
      toast.success(SETTINGS_SAVED_COPY);
      setPending(null);
    } catch (error: unknown) {
      toast.error(errorText(error));
    }
  };

  const onSubmit = async () => {
    const formValues = await form.validateFields().catch(() => null);
    if (!formValues) return;
    const next = fromFormValues(formValues);
    const effects = settingsEffects(current, next);
    if (effects.length > 0) setPending({ next, effects });
    else await save(next);
  };

  return (
    <Space orientation="vertical" size="middle" className="w-full">
      <Header />
      <Card size="small">
        <Form
          form={form}
          layout="vertical"
          initialValues={initial}
          onFinish={onSubmit}
          aria-label="Referral settings"
        >
          <SwitchRow
            name="talentReferralRequired"
            label="Talents need a referral code to sign up"
            help="Producers and agencies are never asked for a code. Existing talents keep working either way."
          />
          {current.talentReferralRequired && (
            <Alert
              type="warning"
              showIcon
              className="!mb-4"
              title="On: app builds without the referral field cannot create talent accounts."
            />
          )}
          <SwitchRow
            name="referralsPaused"
            label="Pause new sign-ups by referral"
            help="Every code answers as paused. The app shows the message below."
          />
          <Typography.Text strong>Paused message</Typography.Text>
          <Typography.Paragraph type="secondary" className="!mb-2">
            Shown in the app while sign-ups by referral are paused. Leave both empty for the
            app&apos;s default text.
          </Typography.Paragraph>
          <div className="grid gap-x-4 md:grid-cols-2">
            <Form.Item
              name={['message', 'en']}
              label="English"
              dependencies={[['message', 'ar']]}
              rules={[bothOrNeither('ar', 'Arabic')]}
            >
              <Input.TextArea
                rows={3}
                maxLength={REFERRAL_PAUSED_MESSAGE_MAX_LENGTH}
                showCount
                disabled={update.isPending}
              />
            </Form.Item>
            <Form.Item
              name={['message', 'ar']}
              label="Arabic"
              dependencies={[['message', 'en']]}
              rules={[bothOrNeither('en', 'English')]}
            >
              <Input.TextArea
                rows={3}
                lang="ar"
                dir="rtl"
                maxLength={REFERRAL_PAUSED_MESSAGE_MAX_LENGTH}
                showCount
                disabled={update.isPending}
              />
            </Form.Item>
          </div>
          {paused && !toPausedMessage(values?.message) && (
            <Alert
              type="info"
              showIcon
              className="!mb-4"
              title="No message set: the app shows its default paused text."
            />
          )}
          <Space>
            <Button
              type="primary"
              htmlType="submit"
              loading={update.isPending && !pending}
              disabled={!dirty}
            >
              Save
            </Button>
            <Button disabled={!dirty || update.isPending} onClick={() => form.resetFields()}>
              Discard changes
            </Button>
          </Space>
        </Form>
      </Card>

      <Modal
        open={pending !== null}
        title="Confirm referral settings"
        okText="Yes, save"
        okButtonProps={{ danger: true, loading: update.isPending }}
        onOk={() => pending && save(pending.next)}
        onCancel={() => setPending(null)}
        destroyOnHidden
      >
        <Space
          orientation="vertical"
          size="small"
          className="w-full"
          data-testid="settings-effects"
        >
          {pending?.effects.map((effect) => (
            <Alert
              key={effect.key}
              type="warning"
              showIcon
              title={effect.title}
              description={effect.detail}
            />
          ))}
        </Space>
      </Modal>
    </Space>
  );
}

function Header() {
  return (
    <>
      <Typography.Title level={3} className="!mb-0">
        Referrals
      </Typography.Title>
      <ReferralsTabs />
    </>
  );
}

function SwitchRow({
  name,
  label,
  help,
}: {
  name: keyof SettingsFormValues;
  label: string;
  help: string;
}) {
  const id = `referral-${name}`;
  return (
    <div className="mb-4 flex items-start gap-3">
      <Form.Item name={name} valuePropName="checked" noStyle>
        <Switch id={id} aria-describedby={`${id}-help`} />
      </Form.Item>
      <div>
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <div id={`${id}-help`} className="text-sm opacity-70">
          {help}
        </div>
      </div>
    </div>
  );
}

/** The message goes out in both languages or not at all. */
function bothOrNeither(other: 'en' | 'ar', otherName: string) {
  return ({ getFieldValue }: { getFieldValue: (path: (string | number)[]) => unknown }) => ({
    validator: (_: unknown, value: unknown) => {
      const mine = typeof value === 'string' ? value.trim() : '';
      const theirs = getFieldValue(['message', other]);
      const theirsText = typeof theirs === 'string' ? theirs.trim() : '';
      return !mine && theirsText
        ? Promise.reject(new Error(`Add this too, or clear the ${otherName} text`))
        : Promise.resolve();
    },
  });
}
