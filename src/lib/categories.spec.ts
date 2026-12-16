import { describe, expect, it } from 'vitest';

import { TalentCategoryValues } from '@/shared';
import { CATEGORY_META } from '@/shared/taxonomy/categories';

import {
  roleCategories,
  sortTalentCategories,
  talentCategoryBlurb,
  talentCategoryLabel,
} from './categories';

describe('talentCategoryLabel', () => {
  it('labels every category the API emits from the shared metadata', () => {
    for (const value of TalentCategoryValues) {
      const meta = CATEGORY_META.find((m) => m.value === value);
      expect(meta, value).toBeDefined();
      expect(talentCategoryLabel(value)).toBe(meta?.label.en);
    }
  });

  it('uses the round 4 set 3 names for the new and changed types', () => {
    expect(talentCategoryLabel('FASHION_MODEL')).toBe('Fashion / Editorial Modeling');
    expect(talentCategoryLabel('BEAUTY_MODEL')).toBe('Beauty Modeling');
    expect(talentCategoryLabel('FITNESS_MODEL')).toBe('Fitness / Sports Modeling');
    expect(talentCategoryLabel('PARTS_MODEL')).toBe('Parts Modeling');
    expect(talentCategoryLabel('VOICE_OVER')).toBe('Voice acting');
    expect(talentCategoryLabel('MODEL')).toBe('Modeling (any type)');
  });

  it('humanizes a value it does not know instead of printing it raw', () => {
    expect(talentCategoryLabel('HAND_DANCER')).toBe('Hand dancer');
  });
});

describe('talentCategoryBlurb', () => {
  it('explains MODEL as a kind not chosen yet', () => {
    expect(talentCategoryBlurb('MODEL')).toBe('Modeling, kind not chosen yet');
    expect(talentCategoryBlurb('VOICE_OVER')).toBe('Voice-over and dubbing');
  });

  it('has nothing to say about an unknown value', () => {
    expect(talentCategoryBlurb('HAND_DANCER')).toBeNull();
  });
});

describe('sortTalentCategories', () => {
  it('puts categories in picker order, MODEL after the nine types, unknowns last', () => {
    expect(
      sortTalentCategories(['NEW_KIND', 'MODEL', 'EXTRA', 'FASHION_MODEL', 'ACTOR', 'OLD_KIND']),
    ).toEqual(['ACTOR', 'FASHION_MODEL', 'EXTRA', 'MODEL', 'NEW_KIND', 'OLD_KIND']);
  });

  it('drops repeats and leaves the input alone', () => {
    const input = ['VOICE_OVER', 'ACTOR', 'VOICE_OVER'];
    expect(sortTalentCategories(input)).toEqual(['ACTOR', 'VOICE_OVER']);
    expect(input).toEqual(['VOICE_OVER', 'ACTOR', 'VOICE_OVER']);
  });
});

describe('roleCategories', () => {
  it("reads a role's categories", () => {
    expect(roleCategories({ category: 'MODEL', categories: ['MODEL', 'ACTOR'] })).toEqual([
      'MODEL',
      'ACTOR',
    ]);
  });

  it('falls back to the single category on a role without a list', () => {
    expect(roleCategories({ category: 'EXTRA', categories: [] })).toEqual(['EXTRA']);
  });
});
