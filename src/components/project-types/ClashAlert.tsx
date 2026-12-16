'use client';

import { Alert, Button } from 'antd';

import { Ar } from '@/components/skills/Controls';
import type { LocalizedLabelView } from '@/shared/taxonomy/skill-taxonomy';

interface ClashAlertProps {
  message: string;
  /** The archived node the admin can restore instead, by its label. */
  restore?: LocalizedLabelView;
  /** Where the archived node sits, under its Arabic label. */
  where?: string;
  pending: boolean;
  onRestore: () => void;
}

/** A duplicate name, shown in the form, with a Restore when the clash is archived. */
export function ClashAlert({ message, restore, where, pending, onRestore }: ClashAlertProps) {
  return (
    <Alert
      type="warning"
      showIcon
      title={message}
      action={
        restore && (
          <Button size="small" loading={pending} onClick={onRestore}>
            Restore {restore.en}
          </Button>
        )
      }
      description={
        restore ? (
          <span>
            <Ar>{restore.ar}</Ar>
            {where ? ` · ${where}` : ''}
          </span>
        ) : undefined
      }
    />
  );
}
