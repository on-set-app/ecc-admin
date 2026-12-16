'use client';

import { PlusOutlined } from '@ant-design/icons';
import { Alert, Button } from 'antd';
import { useState } from 'react';

import { useProjectTypesQuery, useProjectTypeUsageQuery } from '@/api/projectTypes';
import { PageHeader } from '@/components/metrics/Panel';
import { SkeletonBar } from '@/components/metrics/States';
import { errorText } from '@/lib/errors';
import type {
  ProjectTypeGroupView,
  ProjectTypeItemView,
  ProjectTypeTaxonomyView,
} from '@/shared/taxonomy/project-types';

import { ProjectTypeFormModal } from './ProjectTypeFormModal';
import { ProjectTypeGroupCard, type UsageState } from './ProjectTypeGroupCard';
import { ProjectTypeGroupFormModal } from './ProjectTypeGroupFormModal';

const TITLE = 'Project types';
const LEDE =
  'What producers pick as a project’s type, grouped as the app’s picker shows them. Keys never change and nothing is deleted: archive a type and projects that have it keep it. Every type also names the closest of the 8 original types, which older app versions show instead. Apps pick up each change on their next refresh; every change is in the audit trail.';

/** Which form is open: a type (new in `group`, or `type`), or a group (new, or `group`). */
type Editor =
  | { kind: 'type'; group: ProjectTypeGroupView; type?: ProjectTypeItemView }
  | { kind: 'group'; group?: ProjectTypeGroupView };

/**
 * Configure › Project types (round 4 set 3): the admin-managed project type
 * groups and types, on the skills taxonomy's revisioned-list mechanism.
 */
export function ProjectTypesPage() {
  const list = useProjectTypesQuery();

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
            title="Could not load the project types"
            description={errorText(list.error)}
            action={
              <Button onClick={() => list.refetch()} loading={list.isFetching}>
                Retry
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading project types">
            <SkeletonBar height={18} width="40%" />
            <SkeletonBar height={12} />
            <SkeletonBar height={12} width="85%" />
          </div>
        )}
      </div>
    );
  }

  return (
    <ProjectTypesWorkspace
      view={list.data}
      refreshError={list.isError ? list.error : null}
      refreshing={list.isFetching}
      onRefresh={() => void list.refetch()}
    />
  );
}

interface WorkspaceProps {
  view: ProjectTypeTaxonomyView;
  /** The last background reload failed; `view` is the last good copy. */
  refreshError: unknown;
  refreshing: boolean;
  onRefresh: () => void;
}

function ProjectTypesWorkspace({ view, refreshError, refreshing, onRefresh }: WorkspaceProps) {
  const usage = useProjectTypeUsageQuery();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const usageState: UsageState = usage.data ? 'ready' : usage.isError ? 'error' : 'loading';
  const close = () => setEditor(null);

  return (
    <>
      {/* Reorder results for screen readers ("Web series moved to position 2 of 8"). */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
        data-testid="project-types-live"
      >
        {announcement}
      </div>
      <div className="flex flex-col gap-4">
        <PageHeader
          slate={`Configure · revision ${view.revision}`}
          title={TITLE}
          lede={LEDE}
          actions={
            <Button
              icon={<PlusOutlined />}
              aria-label="Add group"
              onClick={() => setEditor({ kind: 'group' })}
            >
              Add group
            </Button>
          }
        />

        {refreshError !== null && (
          <Alert
            type="warning"
            showIcon
            title="Could not refresh the project types"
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

        {view.groups.map((group) => (
          <ProjectTypeGroupCard
            key={group.id}
            view={view}
            group={group}
            usage={usage.data}
            usageState={usageState}
            onEditType={(type) => setEditor({ kind: 'type', group, type })}
            onRenameGroup={() => setEditor({ kind: 'group', group })}
            announce={setAnnouncement}
          />
        ))}
      </div>

      {editor?.kind === 'type' && (
        <ProjectTypeFormModal view={view} group={editor.group} type={editor.type} onClose={close} />
      )}
      {editor?.kind === 'group' && (
        <ProjectTypeGroupFormModal view={view} group={editor.group} onClose={close} />
      )}
    </>
  );
}
