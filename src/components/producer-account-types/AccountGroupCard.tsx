'use client';

import { EditOutlined, InboxOutlined, PlusOutlined, UndoOutlined } from '@ant-design/icons';
import { App, Button, Card, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';

import { SkeletonBar } from '@/components/metrics/States';
import { Ar, IconAction, ReorderButtons } from '@/components/skills/Controls';
import { enumLabel } from '@/lib/labels';
import {
  accountGroupLabel,
  isDefaultAccountType,
  producerUsageText,
} from '@/lib/producerAccountTypes';
import { movedMessage, moveId } from '@/lib/skillTaxonomy';
import type {
  ProducerAccountTypeGroupView,
  ProducerAccountTypeItemView,
  ProducerAccountTypeTaxonomyView,
  ProducerAccountTypeUsageResponse,
} from '@/shared/taxonomy/producer-account-types';

import { useAccountTypeAction } from './useAccountTypeAction';

export type UsageState = 'loading' | 'ready' | 'error';

interface AccountGroupCardProps {
  view: ProducerAccountTypeTaxonomyView;
  group: ProducerAccountTypeGroupView;
  usage: ProducerAccountTypeUsageResponse | undefined;
  usageState: UsageState;
  /** Open the form: a new type in this group, or rename `type`. */
  onEdit: (type?: ProducerAccountTypeItemView) => void;
  /** Say something to screen readers through the page's polite live region. */
  announce: (message: string) => void;
}

/** One fixed account group and its admin-managed types, in display order. */
export function AccountGroupCard({
  view,
  group,
  usage,
  usageState,
  onEdit,
  announce,
}: AccountGroupCardProps) {
  const { run, pending } = useAccountTypeAction(view);
  const { modal } = App.useApp();
  const groupName = accountGroupLabel(group.group);
  const ids = group.types.map((t) => t.id);

  const move = async (type: ProducerAccountTypeItemView, delta: -1 | 1) => {
    const next = moveId(ids, type.id, delta);
    if (!next) return;
    if (await run({ kind: 'reorder', group: group.group, ids: next })) {
      announce(movedMessage(type.label.en, next, type.id));
    }
  };

  const setArchived = (type: ProducerAccountTypeItemView, archived: boolean) =>
    run(
      { kind: 'update', typeId: type.id, input: { archived } },
      {
        success: archived
          ? `Archived “${type.label.en}”. The app stops offering it; producers who have it keep it.`
          : `Restored “${type.label.en}”.`,
      },
    );

  // The server still gives the default type to sign-ups that pick none, to
  // older app versions and to producers moving into the group, archived or not.
  const archive = (type: ProducerAccountTypeItemView) => {
    if (!isDefaultAccountType(group.group, type.key)) return void setArchived(type, true);
    modal.confirm({
      title: `Archive “${type.label.en}”?`,
      content: `It is ${groupName}’s default type. Producers who join without picking a type, older app versions and accounts that move into ${groupName} still get it while it is archived; only the new app’s picker stops offering it.`,
      okText: 'Archive anyway',
      okButtonProps: { danger: true },
      onOk: () => setArchived(type, true),
    });
  };

  const usageCell = (type: ProducerAccountTypeItemView) => {
    if (usageState === 'loading') return <SkeletonBar width={90} />;
    if (usageState === 'error') return '—';
    const producers = usage?.byTypeId[type.id]?.producers ?? 0;
    return (
      <span className={producers === 0 ? 'text-secondary' : undefined}>
        {producerUsageText(producers)}
      </span>
    );
  };

  const columns: ColumnsType<ProducerAccountTypeItemView> = [
    {
      title: 'Type',
      key: 'type',
      render: (_, type) => (
        <div className="flex flex-col">
          <span>
            <span className="font-medium">{type.label.en}</span>
            {isDefaultAccountType(group.group, type.key) && (
              <Tag color="blue" className="!ml-2">
                Default
              </Tag>
            )}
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
    { title: 'Used by', key: 'usage', width: 150, render: (_, type) => usageCell(type) },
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
            busy={pending}
            onMove={(delta) => move(type, delta)}
          />
          <IconAction
            title={`Rename ${type.label.en}`}
            icon={<EditOutlined />}
            onClick={() => onEdit(type)}
          />
          {type.archived ? (
            <IconAction
              title={`Restore ${type.label.en}`}
              icon={<UndoOutlined />}
              onClick={() => void setArchived(type, false)}
            />
          ) : (
            <IconAction
              title={`Archive ${type.label.en}`}
              icon={<InboxOutlined />}
              onClick={() => archive(type)}
            />
          )}
        </span>
      ),
    },
  ];

  return (
    <Card
      size="small"
      title={
        <div className="flex flex-wrap items-baseline gap-2 py-1">
          <h2 className="m-0 text-base font-semibold">{groupName}</h2>
          <Ar>{group.name.ar}</Ar>
          <Tag>{enumLabel(group.entityType)}</Tag>
        </div>
      }
      extra={
        <Button
          size="small"
          icon={<PlusOutlined />}
          aria-label={`Add type to ${groupName}`}
          onClick={() => onEdit()}
        >
          Add type
        </Button>
      }
    >
      <Table<ProducerAccountTypeItemView>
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
