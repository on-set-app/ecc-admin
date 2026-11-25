'use client';

import { Form, Modal, Select, Switch } from 'antd';

import {
  changedFields,
  cleanLabel,
  LEVEL_SCALE_LABELS,
  levelLadder,
  sectionHeading,
  sectionLeveledPicks,
} from '@/lib/skillTaxonomy';
import {
  SkillLevelScaleValues,
  type LocalizedLabelView,
  type SkillGroupView,
  type SkillSectionView,
} from '@/shared/taxonomy/skill-taxonomy';
import type { SkillLevelScale } from '@/shared/taxonomy/skills';

import { LabelFields } from './LabelFields';
import { LevelChangeNotice } from './LevelChangeNotice';
import { useSkills } from './SkillsContext';
import { useTaxonomyAction } from './useTaxonomyAction';

/** Select can't hold null; this stands for "no level scale". */
const NO_LEVELS = 'NONE';
type LevelChoice = SkillLevelScale | typeof NO_LEVELS;

interface SectionFormValues {
  titled: boolean;
  title?: LocalizedLabelView;
  levels: LevelChoice;
}

const LEVEL_OPTIONS = [
  { value: NO_LEVELS, label: 'No levels' },
  ...SkillLevelScaleValues.map((scale) => ({
    value: scale,
    label: `${LEVEL_SCALE_LABELS[scale]} (${levelLadder(scale)})`,
  })),
];

const toScale = (choice: LevelChoice): SkillLevelScale | null =>
  choice === NO_LEVELS ? null : choice;

interface SectionFormModalProps {
  group: SkillGroupView;
  /** Edit this section; create one at the end of the group when absent. */
  section?: SkillSectionView;
  onClose: () => void;
}

export function SectionFormModal({ group, section, onClose }: SectionFormModalProps) {
  const { usage, usageState } = useSkills();
  const { run, pending } = useTaxonomyAction();
  const [form] = Form.useForm<SectionFormValues>();
  const titled = Form.useWatch('titled', form);
  const levels = Form.useWatch('levels', form);

  const initial: SectionFormValues = section
    ? {
        titled: section.title !== null,
        title: section.title ?? { ar: '', en: '' },
        levels: section.levels ?? NO_LEVELS,
      }
    : // A group's first list usually needs no title; later ones do.
      { titled: group.sections.length > 0, title: { ar: '', en: '' }, levels: NO_LEVELS };

  const onSave = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const next = {
      title: values.titled && values.title ? cleanLabel(values.title) : null,
      levels: toScale(values.levels),
    };

    if (section) {
      const input = changedFields({ title: section.title, levels: section.levels }, next);
      if (Object.keys(input).length === 0) return onClose();
      const saved = await run(
        { kind: 'updateSection', sectionId: section.id, input },
        { success: 'Section saved.' },
      );
      if (saved) onClose();
      return;
    }

    const saved = await run(
      { kind: 'createSection', groupId: group.id, input: next },
      { success: `Section added to “${group.name.en}”.` },
    );
    if (saved) onClose();
  };

  return (
    <Modal
      open
      title={
        section ? `Edit section “${sectionHeading(section)}”` : `New section in “${group.name.en}”`
      }
      okText={section ? 'Save' : 'Add section'}
      onOk={onSave}
      onCancel={onClose}
      okButtonProps={{ loading: pending }}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" initialValues={initial} preserve={false}>
        <Form.Item
          name="titled"
          label="Has a title"
          valuePropName="checked"
          extra="An untitled section lists its skills straight under the group name."
        >
          <Switch />
        </Form.Item>
        {titled && <LabelFields name="title" noun="title" />}
        <Form.Item
          name="levels"
          label="Level scale"
          extra="With a scale, talent can say how well they do each skill here."
        >
          <Select options={LEVEL_OPTIONS} aria-label="Level scale" />
        </Form.Item>
      </Form>
      {section && levels !== undefined && (
        <LevelChangeNotice
          from={section.levels}
          to={toScale(levels)}
          leveledPicks={sectionLeveledPicks(section, usage)}
          usageState={usageState}
        />
      )}
    </Modal>
  );
}
