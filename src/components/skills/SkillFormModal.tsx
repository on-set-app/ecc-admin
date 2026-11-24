'use client';

import { Checkbox, Form, Modal, Select } from 'antd';
import type { Rule } from 'antd/es/form';

import { ApiError } from '@/lib/api';
import {
  changedFields,
  cleanLabel,
  duplicateMessage,
  findDuplicateSkill,
  findSection,
  sectionHeading,
  taxonomyErrorText,
  usageOf,
} from '@/lib/skillTaxonomy';
import { ErrorCodes } from '@/shared';
import {
  normalizeSkillLabel,
  type LocalizedLabelView,
  type SkillItemView,
  type SkillSectionView,
} from '@/shared/taxonomy/skill-taxonomy';

import { Ar } from './Controls';
import { LabelFields } from './LabelFields';
import { LevelChangeNotice } from './LevelChangeNotice';
import styles from './Skills.module.css';
import { useSkills } from './SkillsContext';
import { useTaxonomyAction } from './useTaxonomyAction';

interface SkillFormValues {
  label: LocalizedLabelView;
  warn: boolean;
  hideForKids: boolean;
  sectionId: string;
}

const AR_LABEL_PATH: ['label', 'ar'] = ['label', 'ar'];

interface SkillFormModalProps {
  /** The section the skill is in (edit) or is added to (create). */
  section: SkillSectionView;
  /** Edit this skill; create one at the end of the section when absent. */
  skill?: SkillItemView;
  onClose: () => void;
}

export function SkillFormModal({ section, skill, onClose }: SkillFormModalProps) {
  const { taxonomy, usage, usageState } = useSkills();
  const { run, pending } = useTaxonomyAction();
  const [form] = Form.useForm<SkillFormValues>();
  const sectionId = Form.useWatch('sectionId', form);

  const initial: SkillFormValues = skill
    ? {
        label: skill.label,
        warn: skill.warn,
        hideForKids: skill.hideForKids,
        sectionId: section.id,
      }
    : { label: { ar: '', en: '' }, warn: false, hideForKids: false, sectionId: section.id };

  // Mirrors the server's duplicate rule so the admin hears about it before
  // sending. An unchanged label is never re-checked (seed data may repeat).
  const duplicateRule: Rule = {
    validator: (_, value: string | undefined) => {
      if (!value || (skill && normalizeSkillLabel(value) === normalizeSkillLabel(skill.label.ar))) {
        return Promise.resolve();
      }
      const existing = findDuplicateSkill(taxonomy, value, skill?.id);
      return existing ? Promise.reject(new Error(duplicateMessage(existing))) : Promise.resolve();
    },
  };

  /** A server-side duplicate belongs on the Arabic field, not in a toast. */
  const claimDuplicate = (error: unknown): boolean => {
    if (!(error instanceof ApiError) || error.code !== ErrorCodes.SKILL_TAXONOMY_DUPLICATE) {
      return false;
    }
    form.setFields([{ name: AR_LABEL_PATH, errors: [taxonomyErrorText(error, taxonomy)] }]);
    return true;
  };

  const onSave = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const next = { ...values, label: cleanLabel(values.label) };

    if (skill) {
      const input = changedFields(initial, next);
      if (Object.keys(input).length === 0) return onClose();
      const saved = await run(
        { kind: 'updateSkill', skillId: skill.id, input },
        { success: `Saved “${next.label.en}”.`, onError: claimDuplicate },
      );
      if (saved) onClose();
      return;
    }

    const saved = await run(
      {
        kind: 'createSkill',
        sectionId: section.id,
        input: { label: next.label, warn: next.warn, hideForKids: next.hideForKids },
      },
      { success: `Added “${next.label.en}”.`, onError: claimDuplicate },
    );
    if (saved) onClose();
  };

  const sectionOptions = taxonomy.groups.map((group) => ({
    label: group.name.en,
    title: group.name.en,
    options: group.sections.map((candidate) => ({
      value: candidate.id,
      label: `${group.name.en} › ${sectionHeading(candidate)}`,
    })),
  }));
  const target = sectionId ? findSection(taxonomy, sectionId)?.section : undefined;

  return (
    <Modal
      open
      title={skill ? `Edit “${skill.label.en}”` : `New skill in “${sectionHeading(section)}”`}
      okText={skill ? 'Save' : 'Add skill'}
      onOk={onSave}
      onCancel={onClose}
      okButtonProps={{ loading: pending }}
      destroyOnHidden
    >
      {skill && (
        <p className={styles.formNote}>
          Stored as <Ar>{skill.value}</Ar> — permanent. Profiles and roles keep this value; renaming
          changes only what people see.
        </p>
      )}
      <Form form={form} layout="vertical" initialValues={initial} preserve={false}>
        <LabelFields
          name="label"
          noun="label"
          arRules={[duplicateRule]}
          arExtra={
            skill
              ? undefined
              : 'Also becomes the permanent stored value. The label can be renamed later; the stored value cannot.'
          }
        />
        <Form.Item name="warn" valuePropName="checked" className={styles.checkItem}>
          <Checkbox>Safety-sensitive: the app shows a caution note next to it</Checkbox>
        </Form.Item>
        <Form.Item name="hideForKids" valuePropName="checked" className={styles.checkItem}>
          <Checkbox>Hide from kid-talent accounts</Checkbox>
        </Form.Item>
        {skill && (
          <Form.Item
            name="sectionId"
            label="Section"
            extra="Moving puts it last in the new section."
          >
            <Select
              options={sectionOptions}
              showSearch={{ optionFilterProp: 'label' }}
              aria-label="Section"
            />
          </Form.Item>
        )}
      </Form>
      {skill && target && target.id !== section.id && (
        <LevelChangeNotice
          from={section.levels}
          to={target.levels}
          leveledPicks={usageOf(usage, skill.id).leveledPicks}
          usageState={usageState}
        />
      )}
    </Modal>
  );
}
