'use client';

import { FilterOutlined } from '@ant-design/icons';
import { Alert, Button, Select, Space, Table, Tag, Tooltip, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

import { useAdminTalentBlocksQuery, type TalentBlockFilters } from '@/api/talentBlocks';
import { Bidi } from '@/components/text/Bidi';
import { blockReasonOptions, blockReasonText, TalentBlockParams } from '@/lib/blocking';
import { formatDateTime } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { reportPath, ROUTES, userPath } from '@/lib/routes';
import { ALL_FILTER, readEnumParam, withParams } from '@/lib/urlFilters';
import {
  ADMIN_TALENT_BLOCKS_PAGE_SIZE,
  type AdminTalentBlockRow,
} from '@/shared/dto/admin-talent-block';
import { BlockReasonValues } from '@/shared/taxonomy/block-reasons';

import { BlockCascade } from './BlockCascade';

// =============================================================================
// Talent blocks (round 4 set 3): why talents blocked producers, newest first.
// Read only — a block is the talent's to make and undo. The reason and note
// are for moderation and are never shown to the producer.
// =============================================================================

type Party = 'talent' | 'producer';

const PARTY_PARAM: Record<Party, string> = {
  talent: TalentBlockParams.TALENT,
  producer: TalentBlockParams.PRODUCER,
};
const PARTY_LABEL: Record<Party, string> = { talent: 'Talent', producer: 'Producer' };

function readFilters(params: URLSearchParams): TalentBlockFilters {
  const page = Number(params.get(TalentBlockParams.PAGE) ?? '1');
  return {
    reason: readEnumParam(params, TalentBlockParams.REASON, BlockReasonValues),
    talentId: params.get(TalentBlockParams.TALENT) ?? undefined,
    producerId: params.get(TalentBlockParams.PRODUCER) ?? undefined,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

const partyName = (row: AdminTalentBlockRow, party: Party) =>
  party === 'talent' ? row.talent.displayName : row.producer.companyName;

export function TalentBlocksPage() {
  const params = useSearchParams();
  const router = useRouter();
  const filters = readFilters(params);
  const list = useAdminTalentBlocksQuery(filters);
  const rows = list.data?.items ?? [];

  // Every filter change restarts at page 1; paging keeps the filters.
  const apply = (changes: Record<string, string | undefined>) =>
    router.replace(
      withParams(ROUTES.TALENT_BLOCKS, params, { [TalentBlockParams.PAGE]: undefined, ...changes }),
    );

  const partyCell = (row: AdminTalentBlockRow, party: Party) => {
    const person = party === 'talent' ? row.talent : row.producer;
    const name = partyName(row, party);
    const only = party === 'talent' ? `Only blocks by ${name}` : `Only blocks of ${name}`;
    return (
      <Space size={4}>
        <Link href={userPath(person.userId)}>
          <Bidi>{name}</Bidi>
        </Link>
        <Tooltip title={only}>
          <Button
            type="text"
            size="small"
            icon={<FilterOutlined />}
            aria-label={only}
            onClick={() => apply({ [PARTY_PARAM[party]]: person.id })}
          />
        </Tooltip>
      </Space>
    );
  };

  /** A closable chip for an active talent or producer filter, named from the rows when known. */
  const partyChip = (party: Party) => {
    const id = party === 'talent' ? filters.talentId : filters.producerId;
    if (!id) return null;
    const match = rows.find((r) => (party === 'talent' ? r.talent.id : r.producer.id) === id);
    return (
      <Tag
        closable={{ 'aria-label': `Clear the ${PARTY_LABEL[party].toLowerCase()} filter` }}
        onClose={() => apply({ [PARTY_PARAM[party]]: undefined })}
        data-testid={`filter-${party}`}
      >
        {PARTY_LABEL[party]}: {match ? <Bidi>{partyName(match, party)}</Bidi> : id}
      </Tag>
    );
  };

  const columns: ColumnsType<AdminTalentBlockRow> = [
    {
      title: 'Blocked',
      key: 'createdAt',
      width: 170,
      render: (_, r) => (
        <Space orientation="vertical" size={0}>
          {formatDateTime(r.createdAt)}
          {r.updatedAt !== r.createdAt && (
            <Typography.Text type="secondary" className="text-xs">
              updated {formatDateTime(r.updatedAt)}
            </Typography.Text>
          )}
        </Space>
      ),
    },
    { title: 'Talent', key: 'talent', minWidth: 160, render: (_, r) => partyCell(r, 'talent') },
    {
      title: 'Producer',
      key: 'producer',
      minWidth: 160,
      render: (_, r) => partyCell(r, 'producer'),
    },
    {
      title: 'Reason',
      dataIndex: 'reason',
      key: 'reason',
      width: 220,
      render: (reason: string | null) =>
        reason ? (
          blockReasonText(reason)
        ) : (
          <Typography.Text type="secondary">{blockReasonText(reason)}</Typography.Text>
        ),
    },
    {
      title: 'Note',
      dataIndex: 'note',
      key: 'note',
      minWidth: 200,
      render: (note: string | null) =>
        note ? (
          <Typography.Paragraph style={{ whiteSpace: 'pre-wrap' }} className="!mb-0">
            <Bidi>{note}</Bidi>
          </Typography.Paragraph>
        ) : (
          '—'
        ),
    },
    {
      title: 'What it undid',
      key: 'cascade',
      width: 210,
      render: (_, r) => <BlockCascade cascade={r.cascade} />,
    },
    {
      title: 'Report',
      dataIndex: 'reportId',
      key: 'reportId',
      width: 120,
      // The report the block filed, or the direct one it matched.
      render: (reportId: string | null) =>
        reportId ? <Link href={reportPath(reportId)}>Open report</Link> : '—',
    },
  ];

  return (
    <Space orientation="vertical" size="middle" className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Space orientation="vertical" size={0}>
          <Typography.Title level={3} className="!mb-0">
            Talent blocks
          </Typography.Title>
          <Typography.Text type="secondary">
            Why talents blocked producers. Producers never see the reason or the note.
          </Typography.Text>
        </Space>
        <Space wrap>
          {partyChip('talent')}
          {partyChip('producer')}
          <Select<string>
            aria-label="Reason"
            value={filters.reason ?? ALL_FILTER}
            onChange={(v) =>
              apply({ [TalentBlockParams.REASON]: v === ALL_FILTER ? undefined : v })
            }
            style={{ width: 260 }}
            options={[{ value: ALL_FILTER, label: 'All reasons' }, ...blockReasonOptions()]}
          />
        </Space>
      </div>
      {list.isError && (
        <Alert
          type="error"
          showIcon
          title="Could not load talent blocks"
          description={errorText(list.error)}
        />
      )}
      {!list.isError && (
        <Table<AdminTalentBlockRow>
          rowKey={(r) => `${r.talent.id}:${r.producer.id}`}
          columns={columns}
          dataSource={rows}
          loading={list.isPending || list.isFetching}
          size="middle"
          tableLayout="auto"
          locale={{ emptyText: 'No blocks match these filters.' }}
          pagination={{
            // The URL's page, not the response's: while a page loads, the
            // previous page's response is still what list.data holds.
            current: filters.page ?? 1,
            pageSize: list.data?.pageSize ?? ADMIN_TALENT_BLOCKS_PAGE_SIZE,
            total: list.data?.total ?? 0,
            showSizeChanger: false,
            showTotal: (total) => `${total} block${total === 1 ? '' : 's'}`,
            onChange: (page) =>
              router.replace(
                withParams(ROUTES.TALENT_BLOCKS, params, {
                  [TalentBlockParams.PAGE]: page > 1 ? page : undefined,
                }),
              ),
          }}
        />
      )}
    </Space>
  );
}
