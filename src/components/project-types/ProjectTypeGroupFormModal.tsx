'use client';

import { Form, Modal } from 'antd';

import { LabelFields } from '@/components/skills/LabelFields';
import { changedFields, cleanLabel } from '@/lib/skillTaxonomy';
import type {
  ProjectTypeGroupView,
  ProjectTypeTaxonomyView,
} from '@/shared/taxonomy/project-types';
import type { LocalizedLabelView } from '@/shared/taxonomy/skill-taxonomy';

import { ClashAlert } from './ClashAlert';
import { useDuplicateClash } from './useDuplicateClash';
import { useProjectTypeAction } from './useProjectTypeAction';

interface FormValues {
  name: LocalizedLabelView;
}

interface ProjectTypeGroupFormModalProps {
  view: ProjectTypeTaxonomyView;
  /** Rename this group; create one at the end when absent. */
  group?: ProjectTypeGroupView;
  onClose: () => void;
}

export function ProjectTypeGroupFormModal({
  view,
  group,
  onClose,
}: ProjectTypeGroupFormModalProps) {
  const { run, pending } = useProjectTypeAction(view);
  const duplicate = useDuplicateClash();
  const [form] = Form.useForm<FormValues>();
  const initial: FormValues = { name: group?.name ?? { ar: '', en: '' } };

  const onSave = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const name = cleanLabel(values.name);
    duplicate.clear();

    if (group) {
      const input = changedFields(initial, { name });
      if (Object.keys(input).length === 0) return onClose();
      const saved = await run(
        { kind: 'updateGroup', groupId: group.id, input },
        { success: `Saved “${name.en}”.`, onError: duplicate.claim },
      );
      if (saved) onClose();
      return;
    }

    const saved = await run(
      { kind: 'createGroup', input: { name } },
      { success: `Created “${name.en}”. Add types to it.`, onError: duplicate.claim },
    );
    if (saved) onClose();
  };

  const restore = async (existing: ProjectTypeGroupView) => {
    const saved = await run(
      { kind: 'updateGroup', groupId: existing.id, input: { archived: false } },
      { success: `Restored “${existing.name.en}”.` },
    );
    if (saved) onClose();
  };

  const restoreGroup = duplicate.clash?.restoreGroup;

  return (
    <Modal
      open
      title={group ? `Rename “${group.name.en}”` : 'New project type group'}
      okText={group ? 'Save' : 'Create group'}
      onOk={onSave}
      onCancel={onClose}
      okButtonProps={{ loading: pending || duplicate.checking }}
      destroyOnHidden
    >
      <p className="mb-3 text-secondary">
        {group ? (
          <>
            Key <code data-testid="project-type-group-slug">{group.slug}</code> is permanent; apps
            and saved filters use it.
          </>
        ) : (
          'Groups sort the types in the app’s picker. The group’s key is made from its English name and never changes.'
        )}
      </p>
      <Form form={form} layout="vertical" initialValues={initial} preserve={false}>
        <LabelFields name="name" noun="name" />
      </Form>
      {duplicate.clash && (
        <ClashAlert
          message={duplicate.clash.message}
          restore={restoreGroup?.name}
          pending={pending}
          onRestore={() => restoreGroup && void restore(restoreGroup)}
        />
      )}
    </Modal>
  );
}
