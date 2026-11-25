'use client';

import {
  DeleteOutlined,
  EditOutlined,
  InboxOutlined,
  PlusOutlined,
  UndoOutlined,
} from '@ant-design/icons';
import { Alert, App, Button, Tooltip } from 'antd';

import { EmptyState } from '@/components/metrics/States';
import { AUDIENCE_LABELS, groupIconLabel, groupSkillCount } from '@/lib/skillTaxonomy';
import type { SkillGroupView } from '@/shared/taxonomy/skill-taxonomy';

import { Ar } from './Controls';
import { SectionBlock } from './SectionBlock';
import styles from './Skills.module.css';
import { useSkills } from './SkillsContext';
import { useTaxonomyAction } from './useTaxonomyAction';

/** The selected group: its identity, lifecycle actions and sections. */
export function GroupDetail({ group }: { group: SkillGroupView }) {
  const { openEditor } = useSkills();
  const { run, pending } = useTaxonomyAction();
  const { modal } = App.useApp();

  const skillCount = groupSkillCount(group);
  const name = group.name.en;

  const confirmArchive = () =>
    modal.confirm({
      title: `Archive “${name}”?`,
      content:
        'Every picker in the app hides the whole group. Profiles and roles that already list its skills keep showing them. You can restore it any time.',
      okText: 'Archive',
      onOk: () =>
        run(
          { kind: 'updateGroup', groupId: group.id, input: { archived: true } },
          { success: `Archived “${name}”.` },
        ),
    });

  const restore = () =>
    void run(
      { kind: 'updateGroup', groupId: group.id, input: { archived: false } },
      { success: `Restored “${name}”.` },
    );

  const confirmDelete = () =>
    modal.confirm({
      title: `Delete “${name}”?`,
      content: 'It has no skills. This cannot be undone.',
      okText: 'Delete',
      okButtonProps: { danger: true },
      onOk: () =>
        run({ kind: 'deleteGroup', groupId: group.id }, { success: `Deleted “${name}”.` }),
    });

  return (
    <section className={styles.detail} aria-labelledby="skill-group-title">
      <header className={styles.groupHead}>
        <div className={styles.groupHeadText}>
          <p className={`${styles.groupSlate} slate-caps`}>
            {groupIconLabel(group.icon)} icon · {AUDIENCE_LABELS[group.audience]} · {skillCount}{' '}
            skill{skillCount === 1 ? '' : 's'}
          </p>
          <h2 id="skill-group-title" className={styles.groupTitle}>
            {name}
          </h2>
          <Ar className={styles.groupTitleAr}>{group.name.ar}</Ar>
        </div>
        <div className={styles.groupActions}>
          <Button icon={<EditOutlined />} onClick={() => openEditor({ type: 'group', group })}>
            Edit
          </Button>
          {group.archived ? (
            <Button icon={<UndoOutlined />} onClick={restore} loading={pending}>
              Restore
            </Button>
          ) : (
            <Button icon={<InboxOutlined />} onClick={confirmArchive}>
              Archive
            </Button>
          )}
          <Tooltip
            title={
              skillCount > 0
                ? 'Only a group with no skills can be deleted. Archive it instead.'
                : undefined
            }
          >
            <span>
              <Button
                danger
                icon={<DeleteOutlined />}
                disabled={skillCount > 0}
                onClick={confirmDelete}
              >
                Delete
              </Button>
            </span>
          </Tooltip>
        </div>
      </header>

      {group.archived && (
        <Alert
          type="warning"
          showIcon
          title="Archived. Pickers hide this whole group; profiles and roles that already list its skills keep showing them."
        />
      )}

      {group.sections.map((section, index) => (
        <SectionBlock key={section.id} group={group} section={section} index={index} />
      ))}
      {group.sections.length === 0 && (
        <div className={styles.section}>
          <EmptyState>No sections yet. Add one, then add skills to it.</EmptyState>
        </div>
      )}

      <div>
        <Button icon={<PlusOutlined />} onClick={() => openEditor({ type: 'section', group })}>
          Add section
        </Button>
      </div>
    </section>
  );
}
