'use client';

import { Form, Modal, Radio, Select } from 'antd';

import { addedId, AUDIENCE_LABELS, changedFields, cleanLabel } from '@/lib/skillTaxonomy';
import {
  isSkillGroupIcon,
  SKILL_GROUP_ICON_OPTIONS,
  SkillGroupAudienceValues,
  type LocalizedLabelView,
  type SkillGroupAudience,
  type SkillGroupIcon,
  type SkillGroupView,
} from '@/shared/taxonomy/skill-taxonomy';

import { LabelFields } from './LabelFields';
import styles from './Skills.module.css';
import { useSkills } from './SkillsContext';
import { useTaxonomyAction } from './useTaxonomyAction';

interface GroupFormValues {
  name: LocalizedLabelView;
  icon: SkillGroupIcon;
  audience: SkillGroupAudience;
}

const DEFAULT_ICON: SkillGroupIcon = 'star';

const ICON_OPTIONS = SKILL_GROUP_ICON_OPTIONS.map((option) => ({
  value: option.value,
  label: option.label,
}));

const AUDIENCE_OPTIONS = SkillGroupAudienceValues.map((value) => ({
  value,
  label: AUDIENCE_LABELS[value],
}));

interface GroupFormModalProps {
  /** Edit this group; create a new one when absent. */
  group?: SkillGroupView;
  onClose: () => void;
  onCreated: (groupId: string) => void;
}

export function GroupFormModal({ group, onClose, onCreated }: GroupFormModalProps) {
  const { taxonomy } = useSkills();
  const { run, pending } = useTaxonomyAction();
  const [form] = Form.useForm<GroupFormValues>();

  const initial: GroupFormValues = group
    ? {
        name: group.name,
        // The read types icon as a plain string; an off-list value shows the default.
        icon: isSkillGroupIcon(group.icon) ? group.icon : DEFAULT_ICON,
        audience: group.audience,
      }
    : { name: { ar: '', en: '' }, icon: DEFAULT_ICON, audience: 'ALL' };

  const onSave = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const next: GroupFormValues = { ...values, name: cleanLabel(values.name) };

    if (group) {
      const input = changedFields(initial, next);
      if (Object.keys(input).length === 0) return onClose();
      const saved = await run(
        { kind: 'updateGroup', groupId: group.id, input },
        { success: `Saved “${next.name.en}”.` },
      );
      if (saved) onClose();
      return;
    }

    const saved = await run(
      { kind: 'createGroup', input: next },
      { success: `Created “${next.name.en}”. Add a section to start listing skills.` },
    );
    if (!saved) return;
    onClose();
    const id = addedId(taxonomy.groups, saved.groups);
    if (id) onCreated(id);
  };

  return (
    <Modal
      open
      title={group ? `Edit “${group.name.en}”` : 'New skill group'}
      okText={group ? 'Save' : 'Create group'}
      onOk={onSave}
      onCancel={onClose}
      okButtonProps={{ loading: pending }}
      destroyOnHidden
    >
      {group && (
        <p className={styles.formNote}>
          Key <code>{group.slug}</code> is permanent; the app uses it internally.
        </p>
      )}
      <Form form={form} layout="vertical" initialValues={initial} preserve={false}>
        <LabelFields name="name" noun="name" />
        <Form.Item name="icon" label="Icon" extra="Shown next to the group in the app.">
          <Select
            options={ICON_OPTIONS}
            showSearch={{ optionFilterProp: 'label' }}
            aria-label="Icon"
          />
        </Form.Item>
        <Form.Item
          name="audience"
          label="Who sees it"
          extra="Kids only: shown only on kid-talent accounts. Adults only: hidden on them."
        >
          <Radio.Group options={AUDIENCE_OPTIONS} optionType="button" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
