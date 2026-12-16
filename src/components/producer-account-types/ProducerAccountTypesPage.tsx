'use client';

import { Alert, Button } from 'antd';
import { useState } from 'react';

import {
  useProducerAccountTypesQuery,
  useProducerAccountTypeUsageQuery,
} from '@/api/producerAccountTypes';
import { PageHeader } from '@/components/metrics/Panel';
import { SkeletonBar } from '@/components/metrics/States';
import { errorText } from '@/lib/errors';
import { orderedAccountGroups } from '@/lib/producerAccountTypes';
import type { ProducerAccountGroup } from '@/shared';
import type {
  ProducerAccountTypeItemView,
  ProducerAccountTypeTaxonomyView,
} from '@/shared/taxonomy/producer-account-types';

import { AccountGroupCard, type UsageState } from './AccountGroupCard';
import { AccountTypeFormModal } from './AccountTypeFormModal';

const TITLE = 'Producer account types';
const LEDE =
  'What producers pick after their account group at sign-up. The four groups are fixed, because they decide what a producer verifies as; the types inside them are yours to add, rename, archive and order. Apps pick up each change on their next refresh; every change is in the audit trail.';

/** Which form is open: a new type in `group`, or a rename of `type`. */
interface Editor {
  group: ProducerAccountGroup;
  type?: ProducerAccountTypeItemView;
}

/**
 * Configure › Producer account types (round 4 set 3): the admin-managed types
 * inside the four fixed producer account groups, on the skills taxonomy's
 * revisioned-list mechanism.
 */
export function ProducerAccountTypesPage() {
  const list = useProducerAccountTypesQuery();

  // A failed background refresh keeps the last good list (see the workspace);
  // only a first load with nothing to show blocks the page.
  if (list.data === undefined) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader slate="Configure" title={TITLE} lede={LEDE} />
        {list.isError ? (
          <Alert
            type="error"
            showIcon
            title="Could not load the producer account types"
            description={errorText(list.error)}
            action={
              <Button onClick={() => list.refetch()} loading={list.isFetching}>
                Retry
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading account types">
            <SkeletonBar height={18} width="40%" />
            <SkeletonBar height={12} />
            <SkeletonBar height={12} width="85%" />
          </div>
        )}
      </div>
    );
  }

  return (
    <AccountTypesWorkspace
      view={list.data}
      refreshError={list.isError ? list.error : null}
      refreshing={list.isFetching}
      onRefresh={() => void list.refetch()}
    />
  );
}

interface WorkspaceProps {
  view: ProducerAccountTypeTaxonomyView;
  /** The last background reload failed; `view` is the last good copy. */
  refreshError: unknown;
  refreshing: boolean;
  onRefresh: () => void;
}

function AccountTypesWorkspace({ view, refreshError, refreshing, onRefresh }: WorkspaceProps) {
  const usage = useProducerAccountTypeUsageQuery();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const usageState: UsageState = usage.data ? 'ready' : usage.isError ? 'error' : 'loading';

  return (
    <>
      {/* Reorder results for screen readers ("Brand moved to position 2 of 4"). */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
        data-testid="account-types-live"
      >
        {announcement}
      </div>
      <div className="flex flex-col gap-4">
        <PageHeader slate={`Configure · revision ${view.revision}`} title={TITLE} lede={LEDE} />

        {refreshError !== null && (
          <Alert
            type="warning"
            showIcon
            title="Could not refresh the producer account types"
            description={`${errorText(refreshError)} Showing the last loaded version; saving still goes to the server, which checks it.`}
            action={
              <Button size="small" onClick={onRefresh} loading={refreshing}>
                Retry
              </Button>
            }
          />
        )}
        {usage.isError && (
          <Alert
            type="warning"
            showIcon
            title={usage.data ? 'Usage counts may be out of date' : 'Usage counts are unavailable'}
            action={
              <Button size="small" onClick={() => usage.refetch()} loading={usage.isFetching}>
                Retry
              </Button>
            }
          />
        )}

        {orderedAccountGroups(view).map((group) => (
          <AccountGroupCard
            key={group.group}
            view={view}
            group={group}
            usage={usage.data}
            usageState={usageState}
            onEdit={(type) => setEditor({ group: group.group, type })}
            announce={setAnnouncement}
          />
        ))}
      </div>

      {editor && (
        <AccountTypeFormModal
          view={view}
          group={editor.group}
          type={editor.type}
          onClose={() => setEditor(null)}
        />
      )}
    </>
  );
}
