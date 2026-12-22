import { describe, expect, it } from 'vitest';

import { ApiError } from '@/lib/api';
import {
  SKILL_LEVEL_SCALES,
  SkillLevelScaleValues,
  type SkillTaxonomyView,
} from '@/shared/taxonomy/skill-taxonomy';

import {
  addedId,
  changedFields,
  cleanLabel,
  findDuplicateSkill,
  findSection,
  currentRungs,
  LEVEL_SCALE_LABELS,
  levelLadder,
  levelScaleChoices,
  levelScaleOf,
  levelsClearedByScaleChange,
  moveId,
  movedMessage,
  searchSkills,
  sectionHeading,
  sectionLeveledPicks,
  taxonomyErrorText,
  taxonomyTotals,
  usageOf,
  usageText,
} from './skillTaxonomy';

const label = (ar: string, en: string) => ({ ar, en });
const skill = (id: string, value: string, en: string, archived = false) => ({
  id,
  value,
  label: label(value, en),
  warn: false,
  hideForKids: false,
  archived,
});

const TAXONOMY: SkillTaxonomyView = {
  revision: 3,
  levelScales: [...SKILL_LEVEL_SCALES],
  groups: [
    {
      id: 'g1',
      slug: 'sport',
      icon: 'soccerball',
      name: label('رياضة', 'Sport'),
      audience: 'ALL',
      archived: false,
      sections: [
        {
          id: 's1',
          title: null,
          levels: 'PRO',
          skills: [skill('k1', 'سباحة', 'Swimming'), skill('k2', 'كرة قدم', 'Football')],
        },
      ],
    },
    {
      id: 'g2',
      slug: 'talk',
      icon: 'mic',
      name: label('صوت', 'Voice'),
      audience: 'ALL',
      archived: false,
      sections: [
        {
          id: 's2',
          title: label('أداء', 'Performance'),
          levels: null,
          skills: [skill('k3', 'تعليق صوتي', 'Voice over', true)],
        },
      ],
    },
  ],
};

describe('moveId', () => {
  it('moves one step and refuses to fall off either end', () => {
    expect(moveId(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c']);
    expect(moveId(['a', 'b', 'c'], 'b', 1)).toEqual(['a', 'c', 'b']);
    expect(moveId(['a', 'b'], 'a', -1)).toBeNull();
    expect(moveId(['a', 'b'], 'b', 1)).toBeNull();
    expect(moveId(['a'], 'zz', 1)).toBeNull();
  });
});

describe('movedMessage', () => {
  it('states the new 1-based position', () => {
    expect(movedMessage('Swimming', ['a', 'k', 'b'], 'k')).toBe(
      'Swimming moved to position 2 of 3',
    );
  });
});

describe('addedId', () => {
  it('finds the node a create added', () => {
    expect(addedId([{ id: 'a' }], [{ id: 'a' }, { id: 'b' }])).toBe('b');
    expect(addedId([{ id: 'a' }], [{ id: 'a' }])).toBeUndefined();
  });
});

describe('changedFields', () => {
  it('keeps only fields whose value changed, comparing nested labels by value', () => {
    const current = { name: label('رياضة', 'Sport'), icon: 'star', audience: 'ALL' };
    expect(changedFields(current, { ...current, name: label('رياضة', 'Sport') })).toEqual({});
    expect(
      changedFields(current, { ...current, name: label('رياضة', 'Sports'), icon: 'car' }),
    ).toEqual({ name: label('رياضة', 'Sports'), icon: 'car' });
  });

  it('treats null and a value as different', () => {
    expect(changedFields({ title: null }, { title: label('أ', 'A') })).toEqual({
      title: label('أ', 'A'),
    });
  });
});

describe('usage', () => {
  const usage = { bySkillId: { k1: { talents: 1, roles: 2, leveledPicks: 4 } } };

  it('reads omitted skills as zeros', () => {
    expect(usageOf(usage, 'k2')).toEqual({ talents: 0, roles: 0, leveledPicks: 0 });
    expect(usageOf(undefined, 'k1').talents).toBe(0);
  });

  it('says who uses a skill', () => {
    expect(usageText(usageOf(usage, 'k1'))).toBe('1 talent · 2 roles');
    expect(usageText({ talents: 0, roles: 1, leveledPicks: 0 })).toBe('1 role');
    expect(usageText(usageOf(usage, 'k2'))).toBe('Unused');
  });

  it('sums leveled picks across a section', () => {
    expect(sectionLeveledPicks(TAXONOMY.groups[0].sections[0], usage)).toBe(4);
  });
});

describe('levelsClearedByScaleChange', () => {
  it('clears every leveled pick when leaving a scale, none when adding one', () => {
    expect(levelsClearedByScaleChange('PRO', 'LANG', 9)).toBe(9);
    expect(levelsClearedByScaleChange('PRO', null, 9)).toBe(9);
    expect(levelsClearedByScaleChange(null, 'PRO', 9)).toBe(0);
    expect(levelsClearedByScaleChange('PRO', 'PRO', 9)).toBe(0);
    // No stored value repeats across scales, the new ones included.
    expect(levelsClearedByScaleChange('BACKGROUND', 'LICENCE', 4)).toBe(4);
    expect(levelsClearedByScaleChange('LICENCE', 'LICENCE', 4)).toBe(0);
  });
});

describe('level scales', () => {
  it('names every shared scale', () => {
    for (const scale of SkillLevelScaleValues) expect(LEVEL_SCALE_LABELS[scale]).toBeTruthy();
  });

  it("reads a scale's rungs from the taxonomy's levelScales", () => {
    const relabelled: SkillTaxonomyView = {
      ...TAXONOMY,
      levelScales: SKILL_LEVEL_SCALES.map((scale) =>
        scale.key === 'LICENCE'
          ? {
              ...scale,
              levels: scale.levels.map((l, i) => ({
                ...l,
                label: { ...l.label, en: `Rung ${i + 1}` },
              })),
            }
          : scale,
      ),
    };
    // The legacy levels among them stay out of the ladder (UX phase B3a).
    expect(levelLadder(levelScaleOf(relabelled, 'LICENCE'))).toBe('Rung 1 · Rung 3 · Rung 4');
  });

  it('leaves the legacy levels out of a ladder', () => {
    const pro = levelScaleOf(TAXONOMY, 'PRO');
    expect(pro.levels.map((l) => l.label.en)).toEqual([
      'Beginner',
      'Hobby',
      'Intermediate',
      'Advanced',
      'Professional',
    ]);
    expect(currentRungs(pro).map((l) => l.label.en)).toEqual([
      'Beginner',
      'Intermediate',
      'Advanced',
    ]);
    expect(levelLadder(pro)).toBe('Beginner · Intermediate · Advanced');
    // A server that predates legacyLevels: every level is a rung.
    expect(levelLadder({ levels: pro.levels })).toBe(
      'Beginner · Hobby · Intermediate · Advanced · Professional',
    );
  });

  it('falls back to the shared scales when the taxonomy predates levelScales', () => {
    const older = { ...TAXONOMY, levelScales: [] };
    expect(levelLadder(levelScaleOf(older, 'BACKGROUND'))).toBe(
      'Familiarity · Work experience · Qualified',
    );
    expect(levelLadder(levelScaleOf(undefined, 'LANG'))).toBe(
      SKILL_LEVEL_SCALES.find((s) => s.key === 'LANG')!
        .levels.map((l) => l.label.en)
        .join(' · '),
    );
  });

  it('offers every scale, named, in the shared order, after no scale', () => {
    const choices = levelScaleChoices(TAXONOMY);
    expect(choices.map((c) => c.key)).toEqual([
      null,
      'LANG',
      'PRO',
      'BACKGROUND',
      'LICENCE',
      'STUNT',
      'ACCENT',
    ]);
    expect(choices.map((c) => c.name)).toEqual([
      'No levels',
      'Language level',
      'Proficiency level',
      'Professional background',
      'Driving licence',
      'Stunt qualification',
      'Accent performance',
    ]);
    expect(choices[0].levels).toEqual([]);
    // Current rungs only: the legacy بتعلم and محترف stay valid but are not offered.
    expect(choices[4].levels.map((l) => l.value)).toEqual([
      'من غير رخصة',
      'رخصة منتهية',
      'معايا رخصة',
    ]);
  });
});

describe('findDuplicateSkill', () => {
  it('matches a folded Arabic label against values and active labels', () => {
    expect(findDuplicateSkill(TAXONOMY, '  سباحة ')?.skill.id).toBe('k1');
    expect(findDuplicateSkill(TAXONOMY, 'غطس')).toBeUndefined();
  });

  it('matches an archived skill by its value', () => {
    expect(findDuplicateSkill(TAXONOMY, 'تعليق   صوتي')?.skill.id).toBe('k3');
  });

  it('ignores the skill being edited', () => {
    expect(findDuplicateSkill(TAXONOMY, 'سباحة', 'k1')).toBeUndefined();
  });
});

describe('searchSkills', () => {
  it('finds by English, Arabic or value, hiding archived on request', () => {
    expect(searchSkills(TAXONOMY, 'swim', true).map((e) => e.skill.id)).toEqual(['k1']);
    expect(searchSkills(TAXONOMY, 'كرة', true).map((e) => e.skill.id)).toEqual(['k2']);
    expect(searchSkills(TAXONOMY, 'voice', true).map((e) => e.skill.id)).toEqual(['k3']);
    expect(searchSkills(TAXONOMY, 'voice', false)).toEqual([]);
    expect(searchSkills(TAXONOMY, '   ', true)).toEqual([]);
  });
});

describe('totals and headings', () => {
  it('counts groups, skills and archived skills', () => {
    expect(taxonomyTotals(TAXONOMY)).toEqual({ groups: 2, skills: 3, archived: 1 });
  });

  it('cleans labels the way the backend folds them', () => {
    expect(cleanLabel({ ar: '  كرة   قدم ', en: ' Foot  ball ' })).toEqual({
      ar: 'كرة قدم',
      en: 'Foot ball',
    });
  });

  it('finds a section with its group', () => {
    expect(findSection(TAXONOMY, 's2')?.group.id).toBe('g2');
    expect(findSection(TAXONOMY, 'nope')).toBeUndefined();
  });

  it('names an untitled section', () => {
    expect(sectionHeading(TAXONOMY.groups[0].sections[0])).toBe('Untitled section');
    expect(sectionHeading(TAXONOMY.groups[1].sections[0])).toBe('Performance');
  });
});

describe('taxonomyErrorText', () => {
  it('names the existing skill on a duplicate, pointing at restore when archived', () => {
    const error = new ApiError(409, 'SKILL_TAXONOMY_DUPLICATE', 'Duplicate', undefined, {
      existingSkillId: 'k3',
    });
    expect(taxonomyErrorText(error, TAXONOMY)).toBe(
      '“Voice over” already exists in Voice › Performance but is archived. Restore it instead.',
    );
  });

  it('gives usage counts on SKILL_IN_USE', () => {
    const error = new ApiError(409, 'SKILL_IN_USE', 'In use', undefined, { talents: 3, roles: 1 });
    expect(taxonomyErrorText(error)).toMatch(/^Still used by 3 talents · 1 role\./);
  });

  it('falls back to the generic text for other errors', () => {
    expect(taxonomyErrorText(new ApiError(400, 'VALIDATION_FAILED', 'Bad label'))).toBe(
      'Bad label',
    );
  });
});
