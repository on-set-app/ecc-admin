'use client';

import { Form, Input } from 'antd';
import type { Rule } from 'antd/es/form';
import type { ReactNode } from 'react';

import { SKILL_TAXONOMY_LABEL_MAX_LENGTH } from '@/shared/taxonomy/skill-taxonomy';

import styles from './Skills.module.css';

const REQUIRED: Rule = { required: true, whitespace: true, message: 'Required' };

interface LabelFieldsProps {
  /** Form path of the { ar, en } object ("name", "label", "title"). */
  name: string;
  /** "name", "label", "title" — for the field labels. */
  noun: string;
  /** Extra checks on the Arabic text (duplicate pre-check). */
  arRules?: Rule[];
  arExtra?: ReactNode;
  /** Extra checks on the English text, and a note under it. */
  enRules?: Rule[];
  enExtra?: ReactNode;
}

/** The Arabic + English pair every taxonomy node (and producer account type) carries. */
export function LabelFields({
  name,
  noun,
  arRules = [],
  arExtra,
  enRules = [],
  enExtra,
}: LabelFieldsProps) {
  return (
    <div className={styles.labelPair}>
      <Form.Item
        name={[name, 'ar']}
        label={`Arabic ${noun}`}
        rules={[REQUIRED, ...arRules]}
        extra={arExtra}
        validateFirst
      >
        <Input
          lang="ar"
          dir="rtl"
          maxLength={SKILL_TAXONOMY_LABEL_MAX_LENGTH}
          className={styles.arInput}
        />
      </Form.Item>
      <Form.Item
        name={[name, 'en']}
        label={`English ${noun}`}
        rules={[REQUIRED, ...enRules]}
        extra={enExtra}
        validateFirst
      >
        <Input maxLength={SKILL_TAXONOMY_LABEL_MAX_LENGTH} />
      </Form.Item>
    </div>
  );
}
