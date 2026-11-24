'use client';

import { AUDIENCE_LABELS, groupSkillCount, moveId } from '@/lib/skillTaxonomy';
import type { SkillGroupView } from '@/shared/taxonomy/skill-taxonomy';

import { Ar, ReorderButtons } from './Controls';
import styles from './Skills.module.css';
import { useTaxonomyAction } from './useTaxonomyAction';

interface GroupRailProps {
  groups: SkillGroupView[];
  /** Null while searching: no group is "current" then. */
  selectedId: string | null;
  onSelect: (groupId: string) => void;
}

/** The groups in display order: pick one to edit, or move it. */
export function GroupRail({ groups, selectedId, onSelect }: GroupRailProps) {
  const { run, pending } = useTaxonomyAction();

  const move = (groupId: string, delta: -1 | 1) => {
    const ids = moveId(
      groups.map((g) => g.id),
      groupId,
      delta,
    );
    if (ids) void run({ kind: 'reorderGroups', ids });
  };

  return (
    <nav aria-label="Skill groups" className={styles.rail}>
      <ol className={styles.railList}>
        {groups.map((group, index) => {
          const selected = group.id === selectedId;
          const count = groupSkillCount(group);
          return (
            <li
              key={group.id}
              className={styles.railItem}
              data-selected={selected}
              data-archived={group.archived}
            >
              <button
                type="button"
                className={styles.railSelect}
                aria-current={selected ? 'true' : undefined}
                onClick={() => onSelect(group.id)}
              >
                <span className={styles.railName}>{group.name.en}</span>
                <Ar className={styles.railNameAr}>{group.name.ar}</Ar>
                <span className={`${styles.railMeta} slate-caps`}>
                  {count} skill{count === 1 ? '' : 's'}
                  {group.audience !== 'ALL' && ` · ${AUDIENCE_LABELS[group.audience]}`}
                  {group.archived && ' · Archived'}
                </span>
              </button>
              <ReorderButtons
                label={group.name.en}
                index={index}
                count={groups.length}
                disabled={pending}
                onMove={(delta) => move(group.id, delta)}
              />
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
