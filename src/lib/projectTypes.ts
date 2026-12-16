import { ApiError } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { ErrorCodes, type ProjectType } from '@/shared';
import { LEGACY_PROJECT_TYPE_MAP } from '@/shared/taxonomy/project-type-seed';
import {
  PROJECT_TYPE_KEY_MAX_LENGTH,
  projectTypeKeyFromLabel,
  type ProjectTypeGroupView,
  type ProjectTypeItemView,
  type ProjectTypeTaxonomyView,
  type ProjectTypeUsageCounts,
} from '@/shared/taxonomy/project-types';
import { normalizeSkillLabel, type LocalizedLabelView } from '@/shared/taxonomy/skill-taxonomy';

import { enumLabel } from './labels';

// =============================================================================
// Project types (round 4 set 3), for the project types editor and wherever a
// project's type shows. Groups and types are admin-managed and come from
// GET /v1/admin/project-types, in display order. A project stores a type's
// permanent `key`; each type also names one of the 8 old values
// (`legacyType`), which older app builds read as the project's `type`.
// =============================================================================

/** The 8 old values. Typed against the shared union: a new one is a compile error until labelled. */
export const LEGACY_PROJECT_TYPE_LABELS: Readonly<Record<ProjectType, string>> = {
  FILM: 'Film',
  TV: 'TV',
  COMMERCIAL: 'Commercial',
  SOCIAL: 'Social media',
  EVENT: 'Event',
  MUSIC_VIDEO: 'Music video',
  WEB: 'Web series',
  SHORT_FILM: 'Short film',
};

export function legacyTypeLabel(value: ProjectType): string {
  return LEGACY_PROJECT_TYPE_LABELS[value];
}

/**
 * The old value that older builds store as this key (the shared old → new
 * map points it here), or null. The server refuses any other legacy value
 * for such a type, so a build reads back the type it wrote.
 */
export function pinnedLegacyType(key: string): ProjectType | null {
  const values = Object.keys(LEGACY_PROJECT_TYPE_MAP) as ProjectType[];
  return values.find((value) => LEGACY_PROJECT_TYPE_MAP[value] === key) ?? null;
}

export interface ProjectTypeLocation {
  group: ProjectTypeGroupView;
  type: ProjectTypeItemView;
}

function locate(
  view: ProjectTypeTaxonomyView | undefined,
  match: (type: ProjectTypeItemView) => boolean,
): ProjectTypeLocation | undefined {
  for (const group of view?.groups ?? []) {
    const type = group.types.find(match);
    if (type) return { group, type };
  }
  return undefined;
}

export function findProjectType(
  view: ProjectTypeTaxonomyView | undefined,
  typeId: string,
): ProjectTypeLocation | undefined {
  return locate(view, (type) => type.id === typeId);
}

export function findProjectTypeGroup(
  view: ProjectTypeTaxonomyView | undefined,
  groupId: string,
): ProjectTypeGroupView | undefined {
  return view?.groups.find((group) => group.id === groupId);
}

/** A stored typeKey's English label; humanized when the list lacks it (or is loading). */
export function projectTypeLabel(view: ProjectTypeTaxonomyView | undefined, key: string): string {
  const found = locate(view, (type) => type.key === key);
  if (!found) return enumLabel(key);
  const archived = found.type.archived || found.group.archived;
  return archived ? `${found.type.label.en} (archived)` : found.type.label.en;
}

// -----------------------------------------------------------------------------
// The key a new type will get. Mirrors the API's create rule (backend
// project-type.rules: findDuplicateType, then newProjectTypeKey) so the form
// previews the key the server will store. Keys are permanent and unique
// across all groups, so every type counts, archived ones included. A type's
// own archived flag decides; its group's does not.
// -----------------------------------------------------------------------------

/** The key of a type whose English label has no Latin letter or digit. */
export const PROJECT_TYPE_KEY_FALLBACK = 'TYPE';
const KEY_SUFFIX_SEPARATOR = '_';
/** The first number a clashing key gets (X, then X_2, X_3, …). */
const FIRST_KEY_SUFFIX = 2;

export type NewProjectTypeKey =
  /** Saving creates the type with this key; `fallback` when the label gave none. */
  | { kind: 'key'; key: string; fallback: boolean }
  /** A live type already uses one of the labels: saving is refused. */
  | { kind: 'taken'; existing: ProjectTypeLocation }
  /** An archived type holds the key: saving is refused with an offer to restore it. */
  | { kind: 'archived'; existing: ProjectTypeLocation };

/** Null until there is an English label. */
export function newProjectTypeKey(
  view: ProjectTypeTaxonomyView,
  label: LocalizedLabelView,
): NewProjectTypeKey | null {
  if (!label.en.trim()) return null;

  const wanted = [label.ar, label.en].map(normalizeSkillLabel).filter(Boolean);
  const taken = locate(
    view,
    (type) =>
      !type.archived &&
      [type.label.ar, type.label.en].some((text) => wanted.includes(normalizeSkillLabel(text))),
  );
  if (taken) return { kind: 'taken', existing: taken };

  const derived = projectTypeKeyFromLabel(label.en);
  const base = derived || PROJECT_TYPE_KEY_FALLBACK;
  const fallback = !derived;
  const holder = locate(view, (type) => type.key === base);
  if (!holder) return { kind: 'key', key: base, fallback };
  if (derived && holder.type.archived) return { kind: 'archived', existing: holder };

  const keys = new Set(view.groups.flatMap((group) => group.types.map((type) => type.key)));
  for (let n = FIRST_KEY_SUFFIX; ; n += 1) {
    const suffix = `${KEY_SUFFIX_SEPARATOR}${n}`;
    const stem = base.slice(0, PROJECT_TYPE_KEY_MAX_LENGTH - suffix.length).replace(/_+$/, '');
    const key = `${stem}${suffix}`;
    if (!keys.has(key)) return { kind: 'key', key, fallback };
  }
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "12 projects · 1 saved search · 3 credits", or "Unused". */
export function projectTypeUsageText(counts: ProjectTypeUsageCounts): string {
  const parts: string[] = [];
  if (counts.projects > 0) parts.push(plural(counts.projects, 'project'));
  if (counts.savedSearches > 0) parts.push(plural(counts.savedSearches, 'saved search'));
  if (counts.credits > 0) parts.push(plural(counts.credits, 'credit'));
  return parts.length ? parts.join(' · ') : 'Unused';
}

// -----------------------------------------------------------------------------
// Errors. A 409 PROJECT_TYPE_DUPLICATE names the clash by id: existingTypeId
// for a type, existingGroupId for a group.
// -----------------------------------------------------------------------------

const stringParam = (params: Record<string, unknown> | undefined, key: string) => {
  const value = params?.[key];
  return typeof value === 'string' ? value : null;
};

function isDuplicate(error: unknown): error is ApiError {
  return error instanceof ApiError && error.code === ErrorCodes.PROJECT_TYPE_DUPLICATE;
}

function duplicateType(
  error: unknown,
  view: ProjectTypeTaxonomyView | undefined,
): ProjectTypeLocation | undefined {
  if (!isDuplicate(error)) return undefined;
  const id = stringParam(error.params, 'existingTypeId');
  return id ? findProjectType(view, id) : undefined;
}

function duplicateGroup(
  error: unknown,
  view: ProjectTypeTaxonomyView | undefined,
): ProjectTypeGroupView | undefined {
  if (!isDuplicate(error)) return undefined;
  const id = stringParam(error.params, 'existingGroupId');
  return id ? findProjectTypeGroup(view, id) : undefined;
}

/** The archived type a duplicate points at, which the admin can restore instead. */
export function archivedDuplicateType(
  error: unknown,
  view: ProjectTypeTaxonomyView | undefined,
): ProjectTypeLocation | undefined {
  const existing = duplicateType(error, view);
  return existing?.type.archived ? existing : undefined;
}

/** The archived group a duplicate points at, which the admin can restore instead. */
export function archivedDuplicateGroup(
  error: unknown,
  view: ProjectTypeTaxonomyView | undefined,
): ProjectTypeGroupView | undefined {
  const existing = duplicateGroup(error, view);
  return existing?.archived ? existing : undefined;
}

function duplicateText(error: ApiError, view: ProjectTypeTaxonomyView | undefined): string {
  const type = duplicateType(error, view);
  if (type) {
    const where = `“${type.type.label.en}” already exists in ${type.group.name.en}`;
    if (!type.type.archived) return `${where}.`;
    // An archived group keeps its types out of the app's picker: both need restoring.
    return type.group.archived
      ? `${where} but is archived, and so is its group. Restore both instead.`
      : `${where} but is archived. Restore it instead.`;
  }
  const group = duplicateGroup(error, view);
  if (group) {
    const which = `The group “${group.name.en}” already has this name`;
    return group.archived ? `${which} but is archived. Restore it instead.` : `${which}.`;
  }
  return 'A project type or group with this name already exists.';
}

/** Copy for the project type error codes; anything else falls back to `errorText`. */
export function projectTypeErrorText(
  error: unknown,
  view: ProjectTypeTaxonomyView | undefined,
): string {
  if (!(error instanceof ApiError)) return errorText(error);
  switch (error.code) {
    case ErrorCodes.PROJECT_TYPE_DUPLICATE:
      return duplicateText(error, view);
    case ErrorCodes.PROJECT_TYPE_STALE_ORDER:
      return 'Someone else changed this list. It has been reloaded; try the move again.';
    case ErrorCodes.PROJECT_TYPE_INVALID: {
      const key = stringParam(error.params, 'typeKey') ?? 'That type';
      const name = locate(view, (type) => type.key === key)?.type.label.en ?? key;
      return error.params?.archived === true
        ? `${name} is archived; pick another type.`
        : `${name} is not a project type.`;
    }
    case ErrorCodes.VALIDATION_FAILED: {
      const pinned = stringParam(error.params, 'legacyType');
      if (stringParam(error.params, 'field') !== 'legacyType' || !pinned) return errorText(error);
      return `Older app versions store ${pinned} as this type, so its legacy value stays ${pinned}.`;
    }
    case ErrorCodes.NOT_FOUND:
      return 'It no longer exists. The list has been reloaded.';
    default:
      return errorText(error);
  }
}
