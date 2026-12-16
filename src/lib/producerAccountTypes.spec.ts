import { describe, expect, it } from 'vitest';

import { ApiError } from '@/lib/api';
import { ErrorCodes } from '@/shared';
import {
  PRODUCER_ACCOUNT_TYPE_KEY_MAX_LENGTH,
  PRODUCER_ACCOUNT_TYPE_TAXONOMY_SEED,
  type ProducerAccountTypeItemView,
  type ProducerAccountTypeTaxonomyView,
} from '@/shared/taxonomy/producer-account-types';

import {
  accountGroupLabel,
  accountTypeErrorText,
  accountTypeLabel,
  archivedDuplicate,
  findAccountType,
  isDefaultAccountType,
  newAccountTypeKey,
  orderedAccountGroups,
  producerUsageText,
  socialPlatformLabel,
} from './producerAccountTypes';

const CASTING = {
  id: 'pat_casting',
  key: 'CASTING_AGENCY',
  label: { ar: 'وكالة كاستينج', en: 'Casting agency' },
  archived: true,
};

/** The seed with an archived Casting agency added to AGENCY, served in API order. */
const VIEW: ProducerAccountTypeTaxonomyView = {
  revision: 7,
  groups: [...PRODUCER_ACCOUNT_TYPE_TAXONOMY_SEED.groups]
    .reverse()
    .map((g) => (g.group === 'AGENCY' ? { ...g, types: [...g.types, CASTING] } : g)),
};

const apiError = (code: string, params?: Record<string, unknown>) =>
  new ApiError(409, code, 'Conflict', undefined, params);

describe('orderedAccountGroups', () => {
  it('shows the four groups in display order whatever order they arrive in', () => {
    expect(orderedAccountGroups(VIEW).map((g) => g.group)).toEqual([
      'PRODUCTION_COMPANY',
      'BRAND',
      'AGENCY',
      'INDEPENDENT',
    ]);
  });
});

describe('labels', () => {
  it('names a group from the shared group table', () => {
    expect(accountGroupLabel('PRODUCTION_COMPANY')).toBe('Production company');
    expect(accountGroupLabel('INDEPENDENT')).toBe('Independent professional');
    expect(accountGroupLabel('COLLECTIVE')).toBe('Collective');
  });

  it('labels a stored type key from the list, marking an archived one', () => {
    expect(accountTypeLabel(VIEW, 'ADVERTISING_AGENCY')).toBe('Advertising Agency');
    expect(accountTypeLabel(VIEW, 'CASTING_AGENCY')).toBe('Casting agency (archived)');
  });

  it('humanizes a key the list does not have, or while it loads', () => {
    expect(accountTypeLabel(VIEW, 'POST_PRODUCTION_HOUSE')).toBe('Post production house');
    expect(accountTypeLabel(undefined, 'MEDIA_PRODUCTION_HOUSE')).toBe('Media production house');
  });

  it('labels every social platform, LinkedIn included', () => {
    expect(socialPlatformLabel('LINKEDIN')).toBe('LinkedIn');
    expect(socialPlatformLabel('IMDB')).toBe('IMDb');
    expect(socialPlatformLabel('MASTODON')).toBe('Mastodon');
  });
});

describe('isDefaultAccountType', () => {
  it("knows each group's default type", () => {
    expect(isDefaultAccountType('AGENCY', 'ADVERTISING_AGENCY')).toBe(true);
    expect(isDefaultAccountType('AGENCY', 'CASTING_AGENCY')).toBe(false);
    expect(isDefaultAccountType('BRAND', 'ADVERTISING_AGENCY')).toBe(false);
  });
});

describe('findAccountType', () => {
  it('finds a type and its group by id', () => {
    expect(findAccountType(VIEW, 'pat_casting')).toMatchObject({
      group: { group: 'AGENCY' },
      type: { key: 'CASTING_AGENCY' },
    });
    expect(findAccountType(VIEW, 'nope')).toBeUndefined();
  });
});

describe('producerUsageText', () => {
  it('counts producers', () => {
    expect(producerUsageText(0)).toBe('Unused');
    expect(producerUsageText(1)).toBe('1 producer');
    expect(producerUsageText(12)).toBe('12 producers');
  });
});

describe('duplicates', () => {
  it('offers the archived type a duplicate points at for a restore', () => {
    const error = apiError(ErrorCodes.PRODUCER_ACCOUNT_TYPE_DUPLICATE, {
      existingTypeId: 'pat_casting',
    });
    expect(archivedDuplicate(error, VIEW)?.type.id).toBe('pat_casting');
    expect(accountTypeErrorText(error, VIEW)).toBe(
      '“Casting agency” already exists in Agency but is archived. Restore it instead.',
    );
  });

  it('offers no restore when the clashing type is live', () => {
    const error = apiError(ErrorCodes.PRODUCER_ACCOUNT_TYPE_DUPLICATE, {
      existingTypeId: 'pat_brand',
    });
    expect(archivedDuplicate(error, VIEW)).toBeUndefined();
    expect(accountTypeErrorText(error, VIEW)).toBe('“Brand” already exists in Brand.');
  });

  it('still explains a duplicate it cannot find in the list', () => {
    const error = apiError(ErrorCodes.PRODUCER_ACCOUNT_TYPE_DUPLICATE, { existingTypeId: 'x' });
    expect(archivedDuplicate(error, VIEW)).toBeUndefined();
    expect(accountTypeErrorText(error, VIEW)).toBe(
      'An account type with this name already exists.',
    );
  });
});

describe('accountTypeErrorText', () => {
  it('explains a stale order, an invalid type and a missing one', () => {
    expect(accountTypeErrorText(apiError(ErrorCodes.PRODUCER_ACCOUNT_TYPE_STALE_ORDER), VIEW)).toBe(
      'Someone else changed this list. It has been reloaded; try the move again.',
    );
    expect(
      accountTypeErrorText(
        apiError(ErrorCodes.PRODUCER_ACCOUNT_TYPE_INVALID, {
          accountTypeKey: 'CASTING_AGENCY',
          accountGroup: 'AGENCY',
        }),
        VIEW,
      ),
    ).toBe('CASTING_AGENCY is not a live account type of Agency.');
    expect(accountTypeErrorText(apiError(ErrorCodes.NOT_FOUND), VIEW)).toBe(
      'It no longer exists. The list has been reloaded.',
    );
  });
});

describe('newAccountTypeKey (the API rule, previewed)', () => {
  const type = (id: string, key: string, en: string, archived = false) => ({
    id,
    key,
    label: { ar: `ع ${en}`, en },
    archived,
  });
  /** The seed with `types` added to PRODUCTION_COMPANY. */
  const withTypes = (...types: ProducerAccountTypeItemView[]): ProducerAccountTypeTaxonomyView => ({
    revision: 9,
    groups: PRODUCER_ACCOUNT_TYPE_TAXONOMY_SEED.groups.map((g) =>
      g.group === 'PRODUCTION_COMPANY' ? { ...g, types: [...g.types, ...types] } : g,
    ),
  });
  const label = (en: string) => ({ ar: 'جديد', en });

  it('is the key the English label gives when no type holds it', () => {
    expect(newAccountTypeKey(VIEW, label('Post-production house'))).toEqual({
      kind: 'key',
      key: 'POST_PRODUCTION_HOUSE',
    });
  });

  it('has no key for a label without a Latin letter or digit', () => {
    expect(newAccountTypeKey(VIEW, label('  —  '))).toBeNull();
  });

  it('numbers the key past a live type with a different label that holds it: _2, then _3', () => {
    const post = type('pat_post', 'POST_PRODUCTION', 'Post-production');
    expect(newAccountTypeKey(withTypes(post), label('Post production'))).toEqual({
      kind: 'key',
      key: 'POST_PRODUCTION_2',
    });
    const post2 = type('pat_post_2', 'POST_PRODUCTION_2', 'Post / production');
    expect(newAccountTypeKey(withTypes(post, post2), label('Post production'))).toEqual({
      kind: 'key',
      key: 'POST_PRODUCTION_3',
    });
  });

  it('skips a numbered key an archived type holds, since keys are never reused', () => {
    const post = type('pat_post', 'POST_PRODUCTION', 'Post-production');
    const old = type('pat_post_2', 'POST_PRODUCTION_2', 'Post / production', true);
    expect(newAccountTypeKey(withTypes(post, old), label('Post production'))).toEqual({
      kind: 'key',
      key: 'POST_PRODUCTION_3',
    });
  });

  it('counts keys in every group, not only the one the type goes into', () => {
    // The seed's AGENCY default holds ADVERTISING_AGENCY.
    expect(newAccountTypeKey(VIEW, label('Advertising-agency'))).toEqual({
      kind: 'key',
      key: 'ADVERTISING_AGENCY_2',
    });
  });

  it('cuts a long key to make room for the number, like the API', () => {
    const long = 'A'.repeat(PRODUCER_ACCOUNT_TYPE_KEY_MAX_LENGTH);
    const holder = type('pat_long', long, `${long}!`);
    const preview = newAccountTypeKey(withTypes(holder), label(long));
    expect(preview).toEqual({
      kind: 'key',
      key: `${'A'.repeat(PRODUCER_ACCOUNT_TYPE_KEY_MAX_LENGTH - 2)}_2`,
    });
  });

  it('drops the underscore a cut leaves at the end before numbering', () => {
    const base = `${'A'.repeat(PRODUCER_ACCOUNT_TYPE_KEY_MAX_LENGTH - 3)}_BC`;
    const holder = type('pat_long', base, 'Long one');
    expect(newAccountTypeKey(withTypes(holder), label(base.replace(/_/g, ' ')))).toEqual({
      kind: 'key',
      key: `${'A'.repeat(PRODUCER_ACCOUNT_TYPE_KEY_MAX_LENGTH - 3)}_2`,
    });
  });

  it('points at an archived type that holds the key: saving offers to restore it', () => {
    expect(newAccountTypeKey(VIEW, label('Casting  Agency'))).toEqual({
      kind: 'archived',
      existing: findAccountType(VIEW, 'pat_casting'),
    });
  });

  it('points at a live type that already uses the label: saving is refused', () => {
    expect(newAccountTypeKey(VIEW, label('  advertising   agency '))).toEqual({
      kind: 'taken',
      existing: findAccountType(VIEW, 'pat_advertising_agency'),
    });
    // The Arabic label clashes too, in either language.
    expect(newAccountTypeKey(VIEW, { ar: 'Brand', en: 'Something new' })).toEqual({
      kind: 'taken',
      existing: findAccountType(VIEW, 'pat_brand'),
    });
  });

  it("lets an archived type's label be reused when its key is free", () => {
    const renamed = type('pat_old', 'OLD_KEY', 'Location scouts', true);
    expect(newAccountTypeKey(withTypes(renamed), label('Location scouts'))).toEqual({
      kind: 'key',
      key: 'LOCATION_SCOUTS',
    });
  });
});
