'use client';

import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { App, Button } from 'antd';

import {
  LEVEL_SCALE_LABELS,
  levelLadder,
  levelScaleOf,
  movedMessage,
  moveId,
  NO_LEVEL_SCALE_LABEL,
  sectionHeading,
} from '@/lib/skillTaxonomy';
import type { SkillGroupView, SkillSectionView } from '@/shared/taxonomy/skill-taxonomy';

import { Ar, IconAction, ReorderButtons } from './Controls';
import { SkillTable } from './SkillTable';
import styles from './Skills.module.css';
import { useSkills } from './SkillsContext';
import { useTaxonomyAction } from './useTaxonomyAction';

interface SectionBlockProps {
  group: SkillGroupView;
  section: SkillSectionView;
  index: number;
}

/** One section of a group: its heading, level scale and skills. */
export function SectionBlock({ group, section, index }: SectionBlockProps) {
  const { taxonomy, openEditor, announce } = useSkills();
  const { run, pending } = useTaxonomyAction();
  const { modal } = App.useApp();

  const heading = sectionHeading(section);
  const headingId = `skill-section-${section.id}`;
  const empty = section.skills.length === 0;
  const count = section.skills.length;

  const move = async (delta: -1 | 1) => {
    const ids = moveId(
      group.sections.map((s) => s.id),
      section.id,
      delta,
    );
    if (!ids) return;
    if (await run({ kind: 'reorderSections', groupId: group.id, ids })) {
      announce(movedMessage(`Section ${heading}`, ids, section.id));
    }
  };

  const confirmDelete = () =>
    modal.confirm({
      title: `Delete the section “${heading}”?`,
      content: 'It has no skills. This cannot be undone.',
      okText: 'Delete',
      okButtonProps: { danger: true },
      onOk: () =>
        run({ kind: 'deleteSection', sectionId: section.id }, { success: 'Section deleted.' }),
    });

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <header className={styles.sectionHead}>
        <div className={styles.sectionTitleBlock}>
          <h3 id={headingId} className={styles.sectionTitle} data-untitled={!section.title}>
            {heading}
            {section.title && <Ar className={styles.sectionTitleAr}>{section.title.ar}</Ar>}
          </h3>
          <span className={`${styles.sectionSlate} slate-caps`}>
            {count} skill{count === 1 ? '' : 's'} ·{' '}
            {section.levels
              ? `${LEVEL_SCALE_LABELS[section.levels]}: ${levelLadder(levelScaleOf(taxonomy, section.levels))}`
              : NO_LEVEL_SCALE_LABEL}
          </span>
        </div>
        <div className={styles.rowActions}>
          <ReorderButtons
            label={`section ${heading}`}
            index={index}
            count={group.sections.length}
            busy={pending}
            onMove={move}
          />
          <IconAction
            title={`Edit section ${heading}`}
            icon={<EditOutlined />}
            onClick={() => openEditor({ type: 'section', group, section })}
          />
          <IconAction
            title={
              empty
                ? `Delete section ${heading}`
                : 'Only an empty section can be deleted. Move or delete its skills first.'
            }
            icon={<DeleteOutlined />}
            danger
            disabled={!empty}
            onClick={confirmDelete}
          />
        </div>
      </header>

      <SkillTable
        rows={section.skills.map((skill) => ({ group, section, skill }))}
        section={section}
        emptyText="No skills in this section yet."
      />

      <footer className={styles.sectionFoot}>
        <Button
          type="text"
          icon={<PlusOutlined />}
          onClick={() => openEditor({ type: 'skill', section })}
        >
          Add skill
        </Button>
      </footer>
    </section>
  );
}
