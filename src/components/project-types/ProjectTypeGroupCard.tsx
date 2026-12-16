'use client';

import {
  EditOutlined,
  InboxOutlined,
  LockOutlined,
  PlusOutlined,
  UndoOutlined,
} from '@ant-design/icons';
import { App, Button, Card, Table, Tag, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';

import { useProjectTypeWriteInFlight } from '@/api/projectTypes';
import { SkeletonBar } from '@/components/metrics/States';
import { Ar, IconAction, ReorderButtons } from '@/components/skills/Controls';
import { legacyTypeLabel, pinnedLegacyType, projectTypeUsageText } from '@/lib/projectTypes';
import { movedMessage, moveId } from '@/lib/skillTaxonomy';
import type {
  ProjectTypeGroupView,
  ProjectTypeItemView,
  ProjectTypeTaxonomyView,
  ProjectTypeUsageCounts,
  ProjectTypeUsageResponse,
} from '@/shared/taxonomy/project-types';

import { useProjectTypeAction } from './useProjectTypeAction';

export type UsageState = 'loading' | 'ready' | 'error';

const NO_USAGE: ProjectTypeUsageCounts = { projects: 0, savedSearches: 0, credits: 0 };

interface ProjectTypeGroupCardProps {
  view: ProjectTypeTaxonomyView;
  group: ProjectTypeGroupView;
  usage: ProjectTypeUsageResponse | undefined;
  usageState: UsageState;
  /** Open the type form: a new type in this group, or edit `type`. */
  onEditType: (type?: ProjectTypeItemView) => void;
  onRenameGroup: () => void;
  /** Say something to screen readers through the page's polite live region. */
  announce: (message: string) => void;
}

/** One project type group and its types, in display order. */
export function ProjectTypeGroupCard({
  view,
  group,
  usage,
  usageState,
  onEditType,
  onRenameGroup,
  announce,
}: ProjectTypeGroupCardProps) {
  const { run } = useProjectTypeAction(view);
  // Any card's or form's write holds every move (see useProjectTypeWriteInFlight).
  const writing = useProjectTypeWriteInFlight();
  const { modal } = App.useApp();
  const groupName = group.name.en;
  const groupIds = view.groups.map((g) => g.id);
  const typeIds = group.types.map((t) => t.id);

  const moveGroup = async (delta: -1 | 1) => {
    const next = moveId(groupIds, group.id, delta);
    if (!next) return;
    if (await run({ kind: 'reorderGroups', ids: next })) {
      announce(movedMessage(groupName, next, group.id));
    }
  };

  const moveType = async (type: ProjectTypeItemView, delta: -1 | 1) => {
    const next = moveId(typeIds, type.id, delta);
    if (!next) return;
    if (await run({ kind: 'reorderTypes', groupId: group.id, ids: next })) {
      announce(movedMessage(type.label.en, next, type.id));
    }
  };

  const setGroupArchived = (archived: boolean) =>
    run(
      { kind: 'updateGroup', groupId: group.id, input: { archived } },
      {
        success: archived
          ? `Archived “${groupName}”. The app stops offering its types; projects that have one keep it.`
          : `Restored “${groupName}”.`,
      },
    );

  const archiveGroup = () => {
    const live = group.types.filter((type) => !type.archived).length;
    if (live === 0) return void setGroupArchived(true);
    modal.confirm({
      title: `Archive “${groupName}”?`,
      content: `Its ${live} live type${live === 1 ? '' : 's'} leave the app’s picker with it. Projects that already have one keep it, and restoring the group brings them back.`,
      okText: 'Archive group',
      okButtonProps: { danger: true },
      onOk: () => setGroupArchived(true),
    });
  };

  const setTypeArchived = (type: ProjectTypeItemView, archived: boolean) =>
    run(
      { kind: 'updateType', typeId: type.id, input: { archived } },
      {
        success: archived
          ? `Archived “${type.label.en}”. The app stops offering it; projects that have it keep it.`
          : `Restored “${type.label.en}”.`,
      },
    );

  // Older builds still send the old value, and the server stores it as this
  // type whether archived or not.
  const archiveType = (type: ProjectTypeItemView) => {
    const pinned = pinnedLegacyType(type.key);
    if (!pinned) return void setTypeArchived(type, true);
    modal.confirm({
      title: `Archive “${type.label.en}”?`,
      content: `Older app versions still create projects as ${pinned}, and the server stores those as “${type.label.en}” while it is archived. Only the new app’s picker stops offering it.`,
      okText: 'Archive anyway',
      okButtonProps: { danger: true },
      onOk: () => setTypeArchived(type, true),
    });
  };

  const usageCell = (type: ProjectTypeItemView) => {
    if (usageState === 'loading') return <SkeletonBar width={90} />;
    if (usageState === 'error') return '—';
    const counts = usage?.byTypeId[type.id] ?? NO_USAGE;
    return (
      <span
        className={counts.projects + counts.savedSearches + counts.credits ? '' : 'text-secondary'}
      >
        {projectTypeUsageText(counts)}
      </span>
    );
  };

  const legacyCell = (type: ProjectTypeItemView) => {
    const pinned = pinnedLegacyType(type.key);
    return (
      <span className="inline-flex items-center gap-1">
        {legacyTypeLabel(type.legacyType)} <code className="text-xs">{type.legacyType}</code>
        {pinned && (
          <Tooltip title={`Locked: older app versions store ${pinned} as this type.`}>
            <LockOutlined aria-label={`${type.label.en}’s legacy value is locked`} />
          </Tooltip>
        )}
      </span>
    );
  };

  const columns: ColumnsType<ProjectTypeItemView> = [
    {
      title: 'Type',
      key: 'type',
      render: (_, type) => (
        <div className="flex flex-col">
          <span>
            <span className="font-medium">{type.label.en}</span>
            {type.archived && <Tag className="!ml-2">Archived</Tag>}
          </span>
          <Ar>{type.label.ar}</Ar>
        </div>
      ),
    },
    {
      title: 'Key',
      dataIndex: 'key',
      key: 'key',
      render: (key: string) => <code className="text-xs">{key}</code>,
    },
    { title: 'Legacy value', key: 'legacy', render: (_, type) => legacyCell(type) },
    { title: 'Used by', key: 'usage', width: 220, render: (_, type) => usageCell(type) },
    {
      title: <span className="sr-only">Actions</span>,
      key: 'actions',
      align: 'right',
      width: 170,
      render: (_, type, index) => (
        <span className="inline-flex items-center gap-1">
          <ReorderButtons
            label={type.label.en}
            index={index}
            count={group.types.length}
            busy={writing}
            onMove={(delta) => moveType(type, delta)}
          />
          <IconAction
            title={`Edit ${type.label.en}`}
            icon={<EditOutlined />}
            onClick={() => onEditType(type)}
          />
          {type.archived ? (
            <IconAction
              title={`Restore ${type.label.en}`}
              icon={<UndoOutlined />}
              onClick={() => void setTypeArchived(type, false)}
            />
          ) : (
            <IconAction
              title={`Archive ${type.label.en}`}
              icon={<InboxOutlined />}
              onClick={() => archiveType(type)}
            />
          )}
        </span>
      ),
    },
  ];

  return (
    <Card
      size="small"
      className={group.archived ? 'opacity-70' : undefined}
      title={
        <div className="flex flex-wrap items-baseline gap-2 py-1">
          <h2 className="m-0 text-base font-semibold">{groupName}</h2>
          <Ar>{group.name.ar}</Ar>
          <code className="text-xs text-secondary">{group.slug}</code>
          {group.archived && <Tag>Archived</Tag>}
        </div>
      }
      extra={
        <span className="inline-flex items-center gap-1">
          <ReorderButtons
            label={groupName}
            index={groupIds.indexOf(group.id)}
            count={groupIds.length}
            busy={writing}
            onMove={moveGroup}
          />
          <IconAction
            title={`Rename ${groupName}`}
            icon={<EditOutlined />}
            onClick={onRenameGroup}
          />
          {group.archived ? (
            <IconAction
              title={`Restore ${groupName}`}
              icon={<UndoOutlined />}
              onClick={() => void setGroupArchived(false)}
            />
          ) : (
            <>
              <IconAction
                title={`Archive ${groupName}`}
                icon={<InboxOutlined />}
                onClick={archiveGroup}
              />
              <Button
                size="small"
                icon={<PlusOutlined />}
                aria-label={`Add type to ${groupName}`}
                onClick={() => onEditType()}
              >
                Add type
              </Button>
            </>
          )}
        </span>
      }
    >
      <Table<ProjectTypeItemView>
        rowKey="id"
        columns={columns}
        dataSource={group.types}
        pagination={false}
        size="small"
        tableLayout="auto"
        rowClassName={(type) => (type.archived ? 'opacity-60' : '')}
        locale={{ emptyText: `No types in ${groupName} yet.` }}
      />
    </Card>
  );
}
