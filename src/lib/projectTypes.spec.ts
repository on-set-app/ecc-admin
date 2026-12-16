import { describe, expect, it } from 'vitest';

import { ApiError } from '@/lib/api';
import { ErrorCodes } from '@/shared';
import { PROJECT_TYPE_TAXONOMY_SEED } from '@/shared/taxonomy/project-type-seed';
import {
  PROJECT_TYPE_KEY_MAX_LENGTH,
  type ProjectTypeGroupView,
  type ProjectTypeTaxonomyView,
} from '@/shared/taxonomy/project-types';

import {
  archivedDuplicateGroup,
  archivedDuplicateType,
  findProjectType,
  legacyTypeLabel,
  newProjectTypeKey,
  pinnedLegacyType,
  projectTypeErrorText,
  projectTypeLabel,
  projectTypeUsageText,
} from './projectTypes';

const GENERAL = PROJECT_TYPE_TAXONOMY_SEED.groups[0]!;

const DOCUMENTARY = {
  id: 'pt_documentary',
  key: 'DOCUMENTARY',
  label: { ar: 'وثائقي', en: 'Documentary' },
  archived: true,
  legacyType: 'FILM' as const,
};

const ARCHIVED_GROUP: ProjectTypeGroupView = {
  id: 'ptg_old',
  slug: 'old',
  name: { ar: 'قديم', en: 'Old formats' },
  archived: true,
  types: [
    {
      id: 'pt_radio',
      key: 'RADIO',
      label: { ar: 'راديو', en: 'Radio' },
      archived: false,
      legacyType: 'COMMERCIAL',
    },
    {
      id: 'pt_jingle',
      key: 'JINGLE',
      label: { ar: 'جينجل', en: 'Jingle' },
      archived: true,
      legacyType: 'COMMERCIAL',
    },
  ],
};

/** The seed with an archived Documentary in General and an archived group. */
const VIEW: ProjectTypeTaxonomyView = {
  revision: 7,
  groups: [{ ...GENERAL, types: [...GENERAL.types, DOCUMENTARY] }, ARCHIVED_GROUP],
};

const apiError = (code: string, params?: Record<string, unknown>, status = 409) =>
  new ApiError(status, code, 'Conflict', undefined, params);

describe('projectTypeLabel', () => {
  it('names a stored key from the list', () => {
    expect(projectTypeLabel(VIEW, 'FILM')).toBe('Feature film');
    expect(projectTypeLabel(VIEW, 'MUSIC_VIDEO')).toBe('Music video');
  });

  it('flags a type that is archived, or sits in an archived group', () => {
    expect(projectTypeLabel(VIEW, 'DOCUMENTARY')).toBe('Documentary (archived)');
    expect(projectTypeLabel(VIEW, 'RADIO')).toBe('Radio (archived)');
  });

  it('humanizes a key the list lacks, or while it loads', () => {
    expect(projectTypeLabel(VIEW, 'STAGE_PLAY')).toBe('Stage play');
    expect(projectTypeLabel(undefined, 'SHORT_FILM')).toBe('Short film');
  });
});

describe('legacy values', () => {
  it('labels each old value with its code', () => {
    expect(legacyTypeLabel('MUSIC_VIDEO')).toBe('Music video');
    expect(legacyTypeLabel('SOCIAL')).toBe('Social media');
  });

  it('pins the value the old → new map sends to a type, as the server does', () => {
    expect(pinnedLegacyType('FILM')).toBe('FILM');
    expect(pinnedLegacyType('WEB')).toBe('WEB');
    expect(pinnedLegacyType('DOCUMENTARY')).toBeNull();
  });
});

describe('findProjectType', () => {
  it('finds a type and its group by id', () => {
    expect(findProjectType(VIEW, 'pt_radio')).toMatchObject({
      group: { id: 'ptg_old' },
      type: { key: 'RADIO' },
    });
    expect(findProjectType(VIEW, 'missing')).toBeUndefined();
    expect(findProjectType(undefined, 'pt_radio')).toBeUndefined();
  });
});

describe('newProjectTypeKey (mirrors the API create rule)', () => {
  const label = (en: string, ar = 'جديد') => ({ ar, en });

  it('makes UPPER_SNAKE from the English label', () => {
    expect(newProjectTypeKey(VIEW, label('Stage play'))).toEqual({
      kind: 'key',
      key: 'STAGE_PLAY',
      fallback: false,
    });
    expect(newProjectTypeKey(VIEW, label('Café pop-up'))).toMatchObject({ key: 'CAFE_POP_UP' });
  });

  it('waits for an English label', () => {
    expect(newProjectTypeKey(VIEW, label('  '))).toBeNull();
  });

  it('refuses a label a live type already uses, in either language', () => {
    expect(newProjectTypeKey(VIEW, label('feature  FILM'))).toMatchObject({
      kind: 'taken',
      existing: { type: { key: 'FILM' } },
    });
    expect(newProjectTypeKey(VIEW, label('Movie', 'فيلم سينمائي'))).toMatchObject({
      kind: 'taken',
      existing: { type: { key: 'FILM' } },
    });
  });

  it('counts a live type in an archived group as live, as the server does', () => {
    expect(newProjectTypeKey(VIEW, label('Radio', 'إذاعة'))).toMatchObject({ kind: 'taken' });
  });

  it('points at the archived type that holds the key instead of shadowing it', () => {
    expect(newProjectTypeKey(VIEW, label('Documentary', 'فيلم وثائقي'))).toMatchObject({
      kind: 'archived',
      existing: { type: { id: 'pt_documentary' } },
    });
  });

  it('gives a key another label already holds the first free suffix', () => {
    // "Web" makes WEB, which Web series holds.
    expect(newProjectTypeKey(VIEW, label('Web', 'ويب'))).toEqual({
      kind: 'key',
      key: 'WEB_2',
      fallback: false,
    });
    const withWeb2: ProjectTypeTaxonomyView = {
      ...VIEW,
      groups: [
        {
          ...GENERAL,
          types: [
            ...GENERAL.types,
            { ...DOCUMENTARY, id: 'pt_web2', key: 'WEB_2', archived: false },
          ],
        },
      ],
    };
    expect(newProjectTypeKey(withWeb2, label('Web', 'ويب'))).toMatchObject({ key: 'WEB_3' });
  });

  it('keeps a suffixed key within the maximum length, without a trailing underscore', () => {
    // 61 A's, then "_BC": 64 characters; cut for "_2", it would end in "_".
    const stem = 'A'.repeat(PROJECT_TYPE_KEY_MAX_LENGTH - 3);
    const long = `${stem} BC`;
    const base = `${stem}_BC`;
    const held: ProjectTypeTaxonomyView = {
      ...VIEW,
      groups: [{ ...GENERAL, types: [{ ...DOCUMENTARY, key: base, archived: false }] }],
    };
    const preview = newProjectTypeKey(held, label(long, 'طويل'));
    expect(preview).toMatchObject({ kind: 'key', key: `${stem}_2` });
  });

  it('falls back to TYPE when the English label has no Latin letter or digit', () => {
    expect(newProjectTypeKey(VIEW, label('ـــ', 'نوع'))).toEqual({
      kind: 'key',
      key: 'TYPE',
      fallback: true,
    });
    const typeTaken: ProjectTypeTaxonomyView = {
      ...VIEW,
      groups: [{ ...GENERAL, types: [{ ...DOCUMENTARY, key: 'TYPE' }] }],
    };
    // Only a derived key names an archived holder; the fallback takes a suffix.
    expect(newProjectTypeKey(typeTaken, label('ـــ', 'نوع'))).toMatchObject({ key: 'TYPE_2' });
  });
});

describe('projectTypeUsageText', () => {
  it('lists what uses a type, or says it is unused', () => {
    expect(projectTypeUsageText({ projects: 0, savedSearches: 0, credits: 0 })).toBe('Unused');
    expect(projectTypeUsageText({ projects: 1, savedSearches: 0, credits: 0 })).toBe('1 project');
    expect(projectTypeUsageText({ projects: 12, savedSearches: 1, credits: 3 })).toBe(
      '12 projects · 1 saved search · 3 credits',
    );
  });
});

describe('duplicates', () => {
  it('offers to restore an archived type a duplicate points at', () => {
    const error = apiError(ErrorCodes.PROJECT_TYPE_DUPLICATE, { existingTypeId: 'pt_documentary' });
    expect(archivedDuplicateType(error, VIEW)?.type.key).toBe('DOCUMENTARY');
    expect(projectTypeErrorText(error, VIEW)).toBe(
      '“Documentary” already exists in Project types but is archived. Restore it instead.',
    );
  });

  it('says when the archived type sits in an archived group too', () => {
    const error = apiError(ErrorCodes.PROJECT_TYPE_DUPLICATE, { existingTypeId: 'pt_jingle' });
    expect(archivedDuplicateType(error, VIEW)?.group.id).toBe('ptg_old');
    expect(projectTypeErrorText(error, VIEW)).toBe(
      '“Jingle” already exists in Old formats but is archived, and so is its group. ' +
        'Restore both instead.',
    );
  });

  it('offers nothing for a live clash', () => {
    const error = apiError(ErrorCodes.PROJECT_TYPE_DUPLICATE, { existingTypeId: 'pt_film' });
    expect(archivedDuplicateType(error, VIEW)).toBeUndefined();
    expect(projectTypeErrorText(error, VIEW)).toBe(
      '“Feature film” already exists in Project types.',
    );
  });

  it('names a clashing group, and offers to restore it when archived', () => {
    const archived = apiError(ErrorCodes.PROJECT_TYPE_DUPLICATE, { existingGroupId: 'ptg_old' });
    expect(archivedDuplicateGroup(archived, VIEW)?.id).toBe('ptg_old');
    expect(projectTypeErrorText(archived, VIEW)).toBe(
      'The group “Old formats” already has this name but is archived. Restore it instead.',
    );
    const live = apiError(ErrorCodes.PROJECT_TYPE_DUPLICATE, { existingGroupId: 'ptg_general' });
    expect(archivedDuplicateGroup(live, VIEW)).toBeUndefined();
    expect(projectTypeErrorText(live, VIEW)).toBe(
      'The group “Project types” already has this name.',
    );
  });

  it('falls back to plain copy when the list does not know the clash', () => {
    const error = apiError(ErrorCodes.PROJECT_TYPE_DUPLICATE, { existingTypeId: 'pt_new' });
    expect(archivedDuplicateType(error, VIEW)).toBeUndefined();
    expect(projectTypeErrorText(error, undefined)).toBe(
      'A project type or group with this name already exists.',
    );
  });
});

describe('projectTypeErrorText', () => {
  it('asks for a retry after a stale order', () => {
    expect(projectTypeErrorText(apiError(ErrorCodes.PROJECT_TYPE_STALE_ORDER), VIEW)).toBe(
      'Someone else changed this list. It has been reloaded; try the move again.',
    );
  });

  it('explains an unavailable type key', () => {
    const archived = apiError(
      ErrorCodes.PROJECT_TYPE_INVALID,
      { typeKey: 'DOCUMENTARY', archived: true },
      400,
    );
    expect(projectTypeErrorText(archived, VIEW)).toBe(
      'Documentary is archived; pick another type.',
    );
    const unknown = apiError(
      ErrorCodes.PROJECT_TYPE_INVALID,
      { typeKey: 'NOPE', archived: false },
      400,
    );
    expect(projectTypeErrorText(unknown, VIEW)).toBe('NOPE is not a project type.');
  });

  it('explains a legacy value the old → new map pins', () => {
    const error = apiError(
      ErrorCodes.VALIDATION_FAILED,
      { field: 'legacyType', legacyType: 'FILM' },
      400,
    );
    expect(projectTypeErrorText(error, VIEW)).toBe(
      'Older app versions store FILM as this type, so its legacy value stays FILM.',
    );
  });

  it('says a vanished node was reloaded', () => {
    expect(projectTypeErrorText(apiError(ErrorCodes.NOT_FOUND, undefined, 404), VIEW)).toBe(
      'It no longer exists. The list has been reloaded.',
    );
  });

  it('falls back to the generic text', () => {
    expect(projectTypeErrorText(new Error('Offline'), VIEW)).toBe('Offline');
  });
});
