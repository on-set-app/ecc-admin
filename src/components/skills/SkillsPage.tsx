'use client';

import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { Alert, Button, Input } from 'antd';
import { useCallback, useMemo, useState } from 'react';

import { useSkillTaxonomyQuery, useSkillUsageQuery } from '@/api/skillTaxonomy';
import { EmptyState, SkeletonBar } from '@/components/metrics/States';
import { PageHeader } from '@/components/metrics/Panel';
import { errorText } from '@/lib/errors';
import { searchSkills, taxonomyTotals } from '@/lib/skillTaxonomy';
import type { SkillTaxonomyView } from '@/shared/taxonomy/skill-taxonomy';

import { GroupDetail } from './GroupDetail';
import { GroupFormModal } from './GroupFormModal';
import { GroupRail } from './GroupRail';
import { SectionFormModal } from './SectionFormModal';
import { SkillFormModal } from './SkillFormModal';
import { SkillTable } from './SkillTable';
import styles from './Skills.module.css';
import {
  SkillsProvider,
  type SkillsContextValue,
  type SkillsEditor,
  type UsageState,
} from './SkillsContext';
import { useSkillsUrlState } from './useSkillsUrlState';

const LEDE =
  'What talent can list on their profile and what roles can ask for. Apps pick up each change on their next refresh; every change is in the audit trail.';

/**
 * Configure › Skills: full CRUD over the admin-managed skills taxonomy
 * (groups → sections → skills), with archive/restore, reordering and the
 * usage counts that decide whether a skill may be deleted.
 */
export function SkillsPage() {
  const tree = useSkillTaxonomyQuery();

  if (tree.isPending) {
    return (
      <div className={styles.page}>
        <PageHeader slate="Configure" title="Skills" lede={LEDE} />
        <div className={styles.skeleton} aria-busy="true" aria-label="Loading skills">
          <SkeletonBar height={18} width="40%" />
          <SkeletonBar height={12} />
          <SkeletonBar height={12} width="85%" />
          <SkeletonBar height={12} width="70%" />
        </div>
      </div>
    );
  }

  if (tree.isError) {
    return (
      <div className={styles.page}>
        <PageHeader slate="Configure" title="Skills" lede={LEDE} />
        <Alert
          type="error"
          showIcon
          title="Could not load the skills taxonomy"
          description={errorText(tree.error)}
          action={
            <Button onClick={() => tree.refetch()} loading={tree.isFetching}>
              Retry
            </Button>
          }
        />
      </div>
    );
  }

  return <SkillsWorkspace taxonomy={tree.data} />;
}

function SkillsWorkspace({ taxonomy }: { taxonomy: SkillTaxonomyView }) {
  const usage = useSkillUsageQuery();
  const { groupId, query, write } = useSkillsUrlState();
  const [search, setSearch] = useState(query);
  const [editor, setEditor] = useState<SkillsEditor | null>(null);

  const usageState: UsageState = usage.isPending ? 'loading' : usage.isError ? 'error' : 'ready';
  const searching = search.trim().length > 0;
  const group = taxonomy.groups.find((g) => g.id === groupId) ?? taxonomy.groups[0];
  const totals = taxonomyTotals(taxonomy);

  const showGroup = useCallback(
    (id: string) => {
      setSearch('');
      write({ group: id, q: undefined });
    },
    [write],
  );

  const onSearch = (value: string) => {
    setSearch(value);
    write({ q: value.trim() || undefined });
  };

  const context = useMemo<SkillsContextValue>(
    () => ({ taxonomy, usage: usage.data, usageState, openEditor: setEditor, showGroup }),
    [taxonomy, usage.data, usageState, showGroup],
  );
  const closeEditor = () => setEditor(null);

  return (
    <SkillsProvider value={context}>
      <div className={styles.page}>
        <PageHeader
          slate={`Configure · revision ${taxonomy.revision}`}
          title="Skills"
          lede={LEDE}
          actions={
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setEditor({ type: 'group' })}
            >
              New group
            </Button>
          }
        />

        <div className={styles.toolbar}>
          <Input
            allowClear
            size="large"
            prefix={<SearchOutlined />}
            placeholder="Find a skill by English or Arabic label"
            aria-label="Find a skill"
            className={styles.search}
            value={search}
            onChange={(event) => onSearch(event.target.value)}
          />
          <span className={`${styles.totals} slate-caps`}>
            {totals.groups} groups · {totals.skills} skills · {totals.archived} archived
          </span>
        </div>

        {usageState === 'error' && (
          <Alert
            type="warning"
            showIcon
            title="Usage counts are unavailable"
            description="Delete stays enabled; the server still refuses to delete a skill that is in use."
            action={
              <Button size="small" onClick={() => usage.refetch()} loading={usage.isFetching}>
                Retry
              </Button>
            }
          />
        )}

        {taxonomy.groups.length === 0 ? (
          <div className={styles.section}>
            <EmptyState>No skill groups yet. Create the first one with New group.</EmptyState>
          </div>
        ) : (
          <div className={styles.layout}>
            <GroupRail
              groups={taxonomy.groups}
              selectedId={searching ? null : (group?.id ?? null)}
              onSelect={showGroup}
            />
            {searching ? (
              <SearchResults taxonomy={taxonomy} query={search} />
            ) : (
              group && <GroupDetail key={group.id} group={group} />
            )}
          </div>
        )}
      </div>

      {editor?.type === 'group' && (
        <GroupFormModal group={editor.group} onClose={closeEditor} onCreated={showGroup} />
      )}
      {editor?.type === 'section' && (
        <SectionFormModal group={editor.group} section={editor.section} onClose={closeEditor} />
      )}
      {editor?.type === 'skill' && (
        <SkillFormModal section={editor.section} skill={editor.skill} onClose={closeEditor} />
      )}
    </SkillsProvider>
  );
}

function SearchResults({ taxonomy, query }: { taxonomy: SkillTaxonomyView; query: string }) {
  const results = searchSkills(taxonomy, query, true);
  return (
    <section className={styles.detail} aria-labelledby="skill-search-title">
      <h2 id="skill-search-title" className={styles.searchTitle}>
        {results.length === 1 ? '1 skill matches' : `${results.length} skills match`} “
        {query.trim()}”
      </h2>
      <div className={styles.section}>
        <SkillTable
          rows={results}
          showWhere
          emptyText="No skill matches. Try the other language, or part of the word."
        />
      </div>
    </section>
  );
}
