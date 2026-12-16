'use client';

import { Form, Modal, Select } from 'antd';
import type { Rule } from 'antd/es/form';
import type { ReactNode } from 'react';

import { LabelFields } from '@/components/skills/LabelFields';
import {
  LEGACY_PROJECT_TYPE_LABELS,
  newProjectTypeKey,
  pinnedLegacyType,
  type ProjectTypeLocation,
} from '@/lib/projectTypes';
import { changedFields, cleanLabel } from '@/lib/skillTaxonomy';
import { ProjectTypeValues, type ProjectType } from '@/shared';
import type {
  ProjectTypeGroupView,
  ProjectTypeItemView,
  ProjectTypeTaxonomyView,
} from '@/shared/taxonomy/project-types';
import type { LocalizedLabelView } from '@/shared/taxonomy/skill-taxonomy';

import { ClashAlert } from './ClashAlert';
import { useDuplicateClash } from './useDuplicateClash';
import { useProjectTypeAction } from './useProjectTypeAction';

interface FormValues {
  label: LocalizedLabelView;
  legacyType?: ProjectType;
  groupId: string;
}

const EN_LABEL_PATH: ['label', 'en'] = ['label', 'en'];
const AR_LABEL_PATH: ['label', 'ar'] = ['label', 'ar'];

const LEGACY_REQUIRED: Rule = { required: true, message: 'Pick the closest old type' };

const LEGACY_OPTIONS = ProjectTypeValues.map((value) => ({
  value,
  label: `${LEGACY_PROJECT_TYPE_LABELS[value]} (${value})`,
}));

const LEGACY_EXPLAINED =
  'Older app versions only know the 8 original project types. They show and filter this type as the one picked here.';

interface ProjectTypeFormModalProps {
  view: ProjectTypeTaxonomyView;
  /** The group a new type goes into, or the edited type's group. */
  group: ProjectTypeGroupView;
  /** Edit this type; create one at the end of the group when absent. */
  type?: ProjectTypeItemView;
  onClose: () => void;
}

const existingName = ({ type, group }: ProjectTypeLocation) =>
  `“${type.label.en}” in ${group.archived ? 'the archived group ' : ''}${group.name.en}`;

/** Under the English label: the key a new type will get, or why saving will not create one. */
function newKeyNote(view: ProjectTypeTaxonomyView, label: LocalizedLabelView): ReactNode {
  const preview = newProjectTypeKey(view, label);
  switch (preview?.kind) {
    case undefined:
      return undefined;
    case 'key':
      return (
        <span>
          Key <code data-testid="project-type-key">{preview.key}</code> — permanent.
          {preview.fallback &&
            ' The English label has no Latin letter or digit, so the key is a generic one.'}
        </span>
      );
    case 'taken':
      return (
        <span data-testid="project-type-key-note">
          {existingName(preview.existing)} already uses this name.
        </span>
      );
    case 'archived':
      return (
        <span data-testid="project-type-key-note">
          The archived type {existingName(preview.existing)} holds the key{' '}
          <code>{preview.existing.type.key}</code>. Saving will offer to restore{' '}
          {preview.existing.group.archived ? 'both' : 'it'} instead.
        </span>
      );
  }
}

function legacyNote(type: ProjectTypeItemView | undefined, pinned: ProjectType | null): string {
  if (pinned) return `Older app versions store ${pinned} as this type, so it keeps ${pinned}.`;
  if (!type) return LEGACY_EXPLAINED;
  return `${LEGACY_EXPLAINED} Changing it updates every project of this type.`;
}

export function ProjectTypeFormModal({ view, group, type, onClose }: ProjectTypeFormModalProps) {
  const { run, pending } = useProjectTypeAction(view);
  const duplicate = useDuplicateClash();
  const [form] = Form.useForm<FormValues>();
  const enLabel = Form.useWatch(EN_LABEL_PATH, form) ?? '';
  const arLabel = Form.useWatch(AR_LABEL_PATH, form) ?? '';
  const pinned = type ? pinnedLegacyType(type.key) : null;
  const initial: FormValues = {
    label: type?.label ?? { ar: '', en: '' },
    legacyType: type?.legacyType,
    groupId: group.id,
  };
  const groupOptions = view.groups.map((g) => ({
    value: g.id,
    label: g.archived ? `${g.name.en} (archived)` : g.name.en,
  }));

  const onSave = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    // A locked legacy value and a one-group list leave their fields as loaded.
    const next: FormValues = {
      label: cleanLabel(values.label),
      legacyType: values.legacyType ?? initial.legacyType,
      groupId: values.groupId ?? group.id,
    };
    if (!next.legacyType) return;
    duplicate.clear();

    if (type) {
      const input = changedFields(initial, next);
      if (Object.keys(input).length === 0) return onClose();
      const saved = await run(
        { kind: 'updateType', typeId: type.id, input },
        { success: `Saved “${next.label.en}”.`, onError: duplicate.claim },
      );
      if (saved) onClose();
      return;
    }

    const saved = await run(
      {
        kind: 'createType',
        groupId: group.id,
        input: { label: next.label, legacyType: next.legacyType },
      },
      { success: `Added “${next.label.en}” to ${group.name.en}.`, onError: duplicate.claim },
    );
    if (saved) onClose();
  };

  /**
   * A type in an archived group stays out of the app's picker, so its group
   * is restored too. The API takes either order; the type goes first so that
   * a failed second step leaves only that type restored (still hidden, its
   * group card offers Restore), never the group's other types back without it.
   */
  const restore = async ({ type: existing, group: holder }: ProjectTypeLocation) => {
    const name = `“${existing.label.en}”`;
    const typeRestored = await run(
      { kind: 'updateType', typeId: existing.id, input: { archived: false } },
      { success: holder.archived ? undefined : `Restored ${name}.` },
    );
    if (!typeRestored) return;
    if (holder.archived) {
      await run(
        { kind: 'updateGroup', groupId: holder.id, input: { archived: false } },
        { success: `Restored ${name} and its group “${holder.name.en}”.` },
      );
    }
    onClose();
  };

  const keyNote: ReactNode = type ? (
    <span>
      Key <code data-testid="project-type-key">{type.key}</code> — permanent, it does not change
      with the label.
    </span>
  ) : (
    newKeyNote(view, { ar: arLabel, en: enLabel })
  );
  const restoreType = duplicate.clash?.restoreType;

  return (
    <Modal
      open
      title={type ? `Edit “${type.label.en}”` : `New type in ${group.name.en}`}
      okText={type ? 'Save' : 'Add type'}
      onOk={onSave}
      onCancel={onClose}
      okButtonProps={{ loading: pending || duplicate.checking }}
      destroyOnHidden
    >
      {type && (
        <p className="mb-3 text-secondary">
          Renaming changes what people see. Projects keep the type; the stored key stays.
        </p>
      )}
      <Form form={form} layout="vertical" initialValues={initial} preserve={false}>
        <LabelFields name="label" noun="label" enExtra={keyNote} />
        <Form.Item
          name="legacyType"
          label="Legacy value"
          rules={[LEGACY_REQUIRED]}
          extra={legacyNote(type, pinned)}
        >
          <Select
            aria-label="Legacy value"
            options={LEGACY_OPTIONS}
            placeholder="Closest of the 8 original types"
            disabled={pinned !== null}
          />
        </Form.Item>
        {type && view.groups.length > 1 && (
          <Form.Item
            name="groupId"
            label="Group"
            extra="A moved type goes to the end of its new group."
          >
            <Select aria-label="Group" options={groupOptions} />
          </Form.Item>
        )}
      </Form>
      {duplicate.clash && (
        <ClashAlert
          message={duplicate.clash.message}
          restore={restoreType?.type.label}
          actionText={
            restoreType?.group.archived
              ? `Restore ${restoreType.type.label.en} and ${restoreType.group.name.en}`
              : undefined
          }
          where={restoreType?.group.name.en}
          pending={pending}
          onRestore={() => restoreType && void restore(restoreType)}
        />
      )}
    </Modal>
  );
}
