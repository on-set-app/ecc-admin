import { ApiError } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { ErrorCodes, type ProducerAccountGroup, type SocialPlatform } from '@/shared';
import {
  PRODUCER_ACCOUNT_DEFAULT_TYPE_KEYS,
  PRODUCER_ACCOUNT_GROUPS,
} from '@/shared/taxonomy/producer-account-groups';
import {
  PRODUCER_ACCOUNT_TYPE_KEY_MAX_LENGTH,
  producerAccountTypeKeyFromLabel,
  type ProducerAccountTypeGroupView,
  type ProducerAccountTypeItemView,
  type ProducerAccountTypeTaxonomyView,
} from '@/shared/taxonomy/producer-account-types';
import { normalizeSkillLabel, type LocalizedLabelView } from '@/shared/taxonomy/skill-taxonomy';

import { enumLabel } from './labels';

// =============================================================================
// Producer account groups and types (round 4 set 3), for the account types
// editor and wherever a producer's account shows. The groups are a fixed code
// list (shared PRODUCER_ACCOUNT_GROUPS, also the display order); the types are
// admin-managed and come from GET /v1/admin/producer-account-types.
// =============================================================================

const GROUP_ORDER: readonly string[] = PRODUCER_ACCOUNT_GROUPS.map((meta) => meta.group);

/** The view's groups in display order (Production company, Brand, Agency, Independent). */
export function orderedAccountGroups(
  view: ProducerAccountTypeTaxonomyView,
): ProducerAccountTypeGroupView[] {
  const position = (group: string) => {
    const index = GROUP_ORDER.indexOf(group);
    return index < 0 ? GROUP_ORDER.length : index;
  };
  return [...view.groups].sort((a, b) => position(a.group) - position(b.group));
}

export function accountGroupLabel(group: string): string {
  return PRODUCER_ACCOUNT_GROUPS.find((meta) => meta.group === group)?.label.en ?? enumLabel(group);
}

/** The type every producer of the group gets when none is picked; the server applies it even archived. */
export function isDefaultAccountType(group: ProducerAccountGroup, key: string): boolean {
  return PRODUCER_ACCOUNT_DEFAULT_TYPE_KEYS[group] === key;
}

export interface AccountTypeLocation {
  group: ProducerAccountTypeGroupView;
  type: ProducerAccountTypeItemView;
}

function locate(
  view: ProducerAccountTypeTaxonomyView | undefined,
  match: (type: ProducerAccountTypeItemView) => boolean,
): AccountTypeLocation | undefined {
  for (const group of view?.groups ?? []) {
    const type = group.types.find(match);
    if (type) return { group, type };
  }
  return undefined;
}

export function findAccountType(
  view: ProducerAccountTypeTaxonomyView | undefined,
  typeId: string,
): AccountTypeLocation | undefined {
  return locate(view, (type) => type.id === typeId);
}

/** A stored accountTypeKey's English label; humanized when the list lacks it (or is loading). */
export function accountTypeLabel(
  view: ProducerAccountTypeTaxonomyView | undefined,
  key: string,
): string {
  const found = locate(view, (type) => type.key === key);
  if (!found) return enumLabel(key);
  return found.type.archived ? `${found.type.label.en} (archived)` : found.type.label.en;
}

// -----------------------------------------------------------------------------
// The key a new type will get. Mirrors the API's create rule (backend
// producer-account-type.rules: findLabelClash, then newAccountTypeKey) so the
// form previews the key the server will store. Keys are permanent and unique
// across all groups, so every type counts, archived ones included.
// -----------------------------------------------------------------------------

const KEY_SUFFIX_SEPARATOR = '_';
/** The first number a clashing key gets (X, then X_2, X_3, …). */
const FIRST_KEY_SUFFIX = 2;

export type NewAccountTypeKey =
  /** Saving creates the type with this key. */
  | { kind: 'key'; key: string }
  /** A live type already uses one of the labels: saving is refused. */
  | { kind: 'taken'; existing: AccountTypeLocation }
  /** An archived type holds the key: saving is refused with an offer to restore it. */
  | { kind: 'archived'; existing: AccountTypeLocation };

/** Null while the English label has no Latin letter or digit to make a key from. */
export function newAccountTypeKey(
  view: ProducerAccountTypeTaxonomyView,
  label: LocalizedLabelView,
): NewAccountTypeKey | null {
  const base = producerAccountTypeKeyFromLabel(label.en);
  if (!base) return null;

  const wanted = [label.ar, label.en].map(normalizeSkillLabel).filter(Boolean);
  const taken = locate(
    view,
    (type) =>
      !type.archived &&
      [type.label.ar, type.label.en].some((text) => wanted.includes(normalizeSkillLabel(text))),
  );
  if (taken) return { kind: 'taken', existing: taken };

  const holder = locate(view, (type) => type.key === base);
  if (!holder) return { kind: 'key', key: base };
  if (holder.type.archived) return { kind: 'archived', existing: holder };

  const keys = new Set(view.groups.flatMap((group) => group.types.map((type) => type.key)));
  for (let n = FIRST_KEY_SUFFIX; ; n += 1) {
    const suffix = `${KEY_SUFFIX_SEPARATOR}${n}`;
    const stem = base
      .slice(0, PRODUCER_ACCOUNT_TYPE_KEY_MAX_LENGTH - suffix.length)
      .replace(/_+$/, '');
    const key = `${stem}${suffix}`;
    if (!keys.has(key)) return { kind: 'key', key };
  }
}

export function producerUsageText(producers: number): string {
  if (producers === 0) return 'Unused';
  return `${producers} producer${producers === 1 ? '' : 's'}`;
}

/** Typed against the shared union: a new platform is a compile error until it has a label. */
export const SOCIAL_PLATFORM_LABELS: Readonly<Record<SocialPlatform, string>> = {
  INSTAGRAM: 'Instagram',
  TIKTOK: 'TikTok',
  YOUTUBE: 'YouTube',
  FACEBOOK: 'Facebook',
  X: 'X',
  IMDB: 'IMDb',
  LINKEDIN: 'LinkedIn',
  WEBSITE: 'Website',
};

export function socialPlatformLabel(platform: string): string {
  return SOCIAL_PLATFORM_LABELS[platform as SocialPlatform] ?? enumLabel(platform);
}

function duplicateOf(
  error: unknown,
  view: ProducerAccountTypeTaxonomyView | undefined,
): AccountTypeLocation | undefined {
  if (!(error instanceof ApiError) || error.code !== ErrorCodes.PRODUCER_ACCOUNT_TYPE_DUPLICATE) {
    return undefined;
  }
  const id = error.params?.existingTypeId;
  return typeof id === 'string' ? findAccountType(view, id) : undefined;
}

/**
 * The archived type a 409 PRODUCER_ACCOUNT_TYPE_DUPLICATE points at, which the
 * admin can restore instead. A live clash has nothing to restore.
 */
export function archivedDuplicate(
  error: unknown,
  view: ProducerAccountTypeTaxonomyView | undefined,
): AccountTypeLocation | undefined {
  const existing = duplicateOf(error, view);
  return existing?.type.archived ? existing : undefined;
}

const stringParam = (params: Record<string, unknown> | undefined, key: string) => {
  const value = params?.[key];
  return typeof value === 'string' ? value : null;
};

/** Copy for the account type error codes; anything else falls back to `errorText`. */
export function accountTypeErrorText(
  error: unknown,
  view: ProducerAccountTypeTaxonomyView | undefined,
): string {
  if (!(error instanceof ApiError)) return errorText(error);
  switch (error.code) {
    case ErrorCodes.PRODUCER_ACCOUNT_TYPE_DUPLICATE: {
      const existing = duplicateOf(error, view);
      if (!existing) return 'An account type with this name already exists.';
      const where = accountGroupLabel(existing.group.group);
      return existing.type.archived
        ? `“${existing.type.label.en}” already exists in ${where} but is archived. Restore it instead.`
        : `“${existing.type.label.en}” already exists in ${where}.`;
    }
    case ErrorCodes.PRODUCER_ACCOUNT_TYPE_STALE_ORDER:
      return 'Someone else changed this list. It has been reloaded; try the move again.';
    case ErrorCodes.PRODUCER_ACCOUNT_TYPE_INVALID: {
      const key = stringParam(error.params, 'accountTypeKey') ?? 'That type';
      const group = stringParam(error.params, 'accountGroup');
      return `${key} is not a live account type of ${group ? accountGroupLabel(group) : 'its group'}.`;
    }
    case ErrorCodes.NOT_FOUND:
      return 'It no longer exists. The list has been reloaded.';
    default:
      return errorText(error);
  }
}
