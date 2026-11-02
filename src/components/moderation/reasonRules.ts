import type { Rule } from 'antd/es/form';

import { MODERATION_REASON_MAX_LENGTH, MODERATION_REASON_MIN_LENGTH } from '@/shared';

/**
 * Form rules for any reason a user will read. `whitespace: true` rejects
 * "    " (QA 2026-11-02); the API trims and enforces the same bounds.
 */
export function reasonRules(
  min: number = MODERATION_REASON_MIN_LENGTH,
  max: number = MODERATION_REASON_MAX_LENGTH,
): Rule[] {
  return [
    { required: true, whitespace: true, message: 'A reason is required' },
    {
      validator: (_rule, value: unknown) => {
        const length = typeof value === 'string' ? value.trim().length : 0;
        return length === 0 || (length >= min && length <= max)
          ? Promise.resolve()
          : Promise.reject(new Error(`${min}–${max} characters`));
      },
    },
  ];
}

/** Trim before sending, so what the user reads has no stray padding. */
export function trimReason<T extends { reason?: string }>(input: T): T {
  return input.reason === undefined ? input : { ...input, reason: input.reason.trim() };
}
