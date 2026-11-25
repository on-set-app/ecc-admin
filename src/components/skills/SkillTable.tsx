'use client';

import {
  DeleteOutlined,
  EditOutlined,
  InboxOutlined,
  UndoOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { App, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';

import { SkeletonBar } from '@/components/metrics/States';
import {
  isInUse,
  isSkillArchived,
  movedMessage,
  moveId,
  usageOf,
  usageText,
  whereIs,
  type SkillLocation,
} from '@/lib/skillTaxonomy';
import type { SkillItemView, SkillSectionView } from '@/shared/taxonomy/skill-taxonomy';

import { Ar, IconAction, ReorderButtons } from './Controls';
import styles from './Skills.module.css';
import { useSkills } from './SkillsContext';
import { useTaxonomyAction } from './useTaxonomyAction';

interface SkillTableProps {
  rows: SkillLocation[];
  /** Section mode: the rows are this section's skills, in order, and can move. */
  section?: SkillSectionView;
  /** Search mode: say where each skill lives, with a link to its group. */
  showWhere?: boolean;
  emptyText: string;
}

export function SkillTable({ rows, section, showWhere = false, emptyText }: SkillTableProps) {
  const { usage, usageState, openEditor, showGroup, announce } = useSkills();
  const { run, pending } = useTaxonomyAction();
  const { modal } = App.useApp();

  const move = async (skill: SkillItemView, delta: -1 | 1) => {
    if (!section) return;
    const ids = moveId(
      section.skills.map((s) => s.id),
      skill.id,
      delta,
    );
    if (!ids) return;
    if (await run({ kind: 'reorderSkills', sectionId: section.id, ids })) {
      announce(movedMessage(skill.label.en, ids, skill.id));
    }
  };

  const setArchived = (skill: SkillItemView, archived: boolean) =>
    void run(
      { kind: 'updateSkill', skillId: skill.id, input: { archived } },
      {
        success: archived
          ? `Archived “${skill.label.en}”. Pickers hide it; stored picks keep their label.`
          : `Restored “${skill.label.en}”.`,
      },
    );

  const confirmDelete = (skill: SkillItemView) =>
    modal.confirm({
      title: `Delete “${skill.label.en}”?`,
      content:
        usageState === 'ready'
          ? 'No profile or role uses it, so nothing else changes. This cannot be undone.'
          : 'If a profile or role still uses it, the server refuses and nothing changes. This cannot be undone.',
      okText: 'Delete',
      okButtonProps: { danger: true },
      onOk: () =>
        run(
          { kind: 'deleteSkill', skillId: skill.id },
          { success: `Deleted “${skill.label.en}”.` },
        ),
    });

  const columns: ColumnsType<SkillLocation> = [
    {
      title: 'Skill',
      key: 'skill',
      render: (_, entry) => (
        <SkillCell entry={entry} showWhere={showWhere} onShowGroup={showGroup} />
      ),
    },
    {
      title: 'Used by',
      key: 'usage',
      width: 170,
      responsive: ['md'],
      render: (_, { skill }) => {
        if (usageState === 'loading') return <SkeletonBar width={90} />;
        if (usageState === 'error') return <span className={styles.muted}>—</span>;
        const counts = usageOf(usage, skill.id);
        return (
          <span className={styles.usage}>
            <span className={isInUse(counts) ? undefined : styles.muted}>{usageText(counts)}</span>
            {counts.leveledPicks > 0 && (
              <span className={styles.muted}>{counts.leveledPicks} with a level</span>
            )}
          </span>
        );
      },
    },
    {
      title: <span className="sr-only">Actions</span>,
      key: 'actions',
      align: 'right',
      width: section ? 196 : 120,
      render: (_, { skill, section: home }, index) => {
        const counts = usageOf(usage, skill.id);
        // Unknown usage (still loading, or failed) leaves delete on: the
        // server refuses a skill in use with SKILL_IN_USE either way.
        const blocked = usageState === 'ready' && isInUse(counts);
        return (
          <span className={styles.rowActions}>
            {section && (
              <ReorderButtons
                label={skill.label.en}
                index={index}
                count={rows.length}
                busy={pending}
                onMove={(delta) => move(skill, delta)}
              />
            )}
            <IconAction
              title={`Edit ${skill.label.en}`}
              icon={<EditOutlined />}
              onClick={() => openEditor({ type: 'skill', section: home, skill })}
            />
            {skill.archived ? (
              <IconAction
                title={`Restore ${skill.label.en}`}
                icon={<UndoOutlined />}
                onClick={() => setArchived(skill, false)}
              />
            ) : (
              <IconAction
                title={`Archive ${skill.label.en}`}
                icon={<InboxOutlined />}
                onClick={() => setArchived(skill, true)}
              />
            )}
            <IconAction
              title={
                blocked
                  ? `Used by ${usageText(counts)}. Archive it instead.`
                  : `Delete ${skill.label.en}`
              }
              icon={<DeleteOutlined />}
              danger
              disabled={blocked}
              onClick={() => confirmDelete(skill)}
            />
          </span>
        );
      },
    },
  ];

  return (
    <Table<SkillLocation>
      rowKey={(entry) => entry.skill.id}
      columns={columns}
      dataSource={rows}
      pagination={false}
      size="small"
      tableLayout="auto"
      rowClassName={(entry) => (isSkillArchived(entry) ? styles.archivedRow : '')}
      locale={{ emptyText }}
      className={styles.table}
    />
  );
}

function SkillCell({
  entry,
  showWhere,
  onShowGroup,
}: {
  entry: SkillLocation;
  showWhere: boolean;
  onShowGroup: (groupId: string) => void;
}) {
  const { skill, group } = entry;
  return (
    <div className={styles.skillCell}>
      <div className={styles.skillLine}>
        <span className={styles.skillEn}>{skill.label.en}</span>
        {skill.archived ? <Tag>Archived</Tag> : group.archived && <Tag>Group archived</Tag>}
        {skill.warn && (
          <Tag color="warning" icon={<WarningOutlined />}>
            Safety note
          </Tag>
        )}
        {skill.hideForKids && <Tag>Hidden for kids</Tag>}
      </div>
      <Ar className={styles.skillAr}>{skill.label.ar}</Ar>
      {skill.value !== skill.label.ar && (
        <span className={styles.storedAs}>
          Stored as <Ar>{skill.value}</Ar>
        </span>
      )}
      {showWhere && (
        <button type="button" className={styles.whereLink} onClick={() => onShowGroup(group.id)}>
          {whereIs(entry)}
        </button>
      )}
    </div>
  );
}
