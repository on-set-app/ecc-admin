import { ApiError } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { ErrorCodes } from '@/shared';
import {
  normalizeSkillLabel,
  SKILL_GROUP_ICON_OPTIONS,
  SKILL_LEVEL_SCALES,
  SkillLevelScaleValues,
  type LocalizedLabelView,
  type SkillGroupView,
  type SkillItemView,
  type SkillLevelView,
  type SkillLevelScaleView,
  type SkillSectionView,
  type SkillTaxonomyView,
  type SkillUsageCounts,
  type SkillUsageResponse,
} from '@/shared/taxonomy/skill-taxonomy';
import type { SkillLevelScale } from '@/shared/taxonomy/skills';

// =============================================================================
// Pure helpers for the Skills page: ordering, usage, the level-clearing
// warning, the duplicate pre-check and the copy for taxonomy error codes.
// =============================================================================

/**
 * Scale names. The shared data has each scale's rungs but no name for the
 * scale itself; typed over the shared union, so a new scale is a compile
 * error until it is named here.
 */
export const LEVEL_SCALE_LABELS: Readonly<Record<SkillLevelScale, string>> = {
  LANG: 'Language level',
  PRO: 'Proficiency level',
  BACKGROUND: 'Professional background',
  LICENCE: 'Driving licence',
  // UX phase B3a.
  STUNT: 'Stunt qualification',
  ACCENT: 'Accent performance',
};

export const AUDIENCE_LABELS = {
  ALL: 'Everyone',
  ADULTS: 'Adults only',
  KIDS: 'Kids only',
} as const;

export const UNTITLED_SECTION = 'Untitled section';

const ZERO_USAGE: SkillUsageCounts = { talents: 0, roles: 0, leveledPicks: 0 };

export const NO_LEVEL_SCALE_LABEL = 'No levels';

/**
 * A scale's rungs (lowest first; `value` is what a talent's pick stores),
 * from the taxonomy's levelScales, so level labels are data. A server that
 * predates levelScales falls back to the shared copy.
 */
export function levelScaleOf(
  taxonomy: Pick<SkillTaxonomyView, 'levelScales'> | undefined,
  scale: SkillLevelScale,
): SkillLevelScaleView {
  const live = taxonomy?.levelScales?.find((candidate) => candidate.key === scale);
  return live ?? SKILL_LEVEL_SCALES.find((candidate) => candidate.key === scale)!;
}

/**
 * A scale's current rungs, lowest first. UX phase B3a: `levels` also holds the
 * legacy levels (values that left the ladder but stay valid on stored picks),
 * which `legacyLevels` names; the editor shows the ladder without them.
 */
export function currentRungs(
  scale: Pick<SkillLevelScaleView, 'levels' | 'legacyLevels'>,
): SkillLevelView[] {
  const legacy = new Set((scale.legacyLevels ?? []).map((level) => level.value));
  return scale.levels.filter((level) => !legacy.has(level.value));
}

/** "Familiarity · Work experience · Qualified" */
export function levelLadder(scale: Pick<SkillLevelScaleView, 'levels' | 'legacyLevels'>): string {
  return currentRungs(scale)
    .map((level) => level.label.en)
    .join(' · ');
}

export interface LevelScaleChoice {
  /** null: the section has no scale. */
  key: SkillLevelScale | null;
  name: string;
  levels: readonly SkillLevelView[];
}

/** What a section's scale can be: none, then every shared scale in the shared order. */
export function levelScaleChoices(
  taxonomy: Pick<SkillTaxonomyView, 'levelScales'> | undefined,
): LevelScaleChoice[] {
  return [
    { key: null, name: NO_LEVEL_SCALE_LABEL, levels: [] },
    ...SkillLevelScaleValues.map((key) => ({
      key,
      name: LEVEL_SCALE_LABELS[key],
      levels: currentRungs(levelScaleOf(taxonomy, key)),
    })),
  ];
}

export function groupIconLabel(icon: string): string {
  return SKILL_GROUP_ICON_OPTIONS.find((option) => option.value === icon)?.label ?? icon;
}

export function sectionHeading(section: Pick<SkillSectionView, 'title'>): string {
  return section.title?.en ?? UNTITLED_SECTION;
}

/** Same folding the backend applies to labels: trimmed, inner whitespace collapsed. */
export function cleanLabel(label: LocalizedLabelView): LocalizedLabelView {
  const clean = (text: string) => text.trim().replace(/\s+/g, ' ');
  return { ar: clean(label.ar), en: clean(label.en) };
}

export function findSection(
  taxonomy: SkillTaxonomyView,
  sectionId: string,
): { group: SkillGroupView; section: SkillSectionView } | undefined {
  for (const group of taxonomy.groups) {
    const section = group.sections.find((candidate) => candidate.id === sectionId);
    if (section) return { group, section };
  }
  return undefined;
}

/** `ids` with `id` moved one step up (-1) or down (+1); null at either end. */
export function moveId(ids: readonly string[], id: string, delta: -1 | 1): string[] | null {
  const from = ids.indexOf(id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= ids.length) return null;
  const next = [...ids];
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

/** Live-region text after a move: "Swimming moved to position 3 of 8". */
export function movedMessage(label: string, ids: readonly string[], id: string): string {
  return `${label} moved to position ${ids.indexOf(id) + 1} of ${ids.length}`;
}

/** The first id in `after` that `before` did not have (what a create added). */
export function addedId(
  before: readonly { id: string }[],
  after: readonly { id: string }[],
): string | undefined {
  const known = new Set(before.map((node) => node.id));
  return after.find((node) => !known.has(node.id))?.id;
}

/**
 * The fields of `next` that differ from `current`, so a PATCH (and its audit
 * entry) carries only what the admin actually changed.
 */
export function changedFields<T extends object>(current: T, next: T): Partial<T> {
  const changed: Partial<T> = {};
  for (const key of Object.keys(next) as (keyof T)[]) {
    if (JSON.stringify(next[key]) !== JSON.stringify(current[key])) changed[key] = next[key];
  }
  return changed;
}

export function usageOf(usage: SkillUsageResponse | undefined, skillId: string): SkillUsageCounts {
  return usage?.bySkillId[skillId] ?? ZERO_USAGE;
}

export function isInUse(counts: SkillUsageCounts): boolean {
  return counts.talents > 0 || counts.roles > 0;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "12 talents · 3 roles", or "Unused". */
export function usageText(counts: SkillUsageCounts): string {
  if (!isInUse(counts)) return 'Unused';
  const parts: string[] = [];
  if (counts.talents > 0) parts.push(plural(counts.talents, 'talent'));
  if (counts.roles > 0) parts.push(plural(counts.roles, 'role'));
  return parts.join(' · ');
}

/**
 * Stored levels a scale change would clear. No stored value repeats across
 * the scales (LANG, PRO, BACKGROUND, LICENCE), so leaving a scale (for
 * another one or for none) clears every leveled pick in the section; adding
 * a scale to an unleveled one clears none.
 */
export function levelsClearedByScaleChange(
  from: SkillLevelScale | null,
  to: SkillLevelScale | null,
  leveledPicks: number,
): number {
  return from !== null && from !== to ? leveledPicks : 0;
}

export function sectionLeveledPicks(
  section: SkillSectionView,
  usage: SkillUsageResponse | undefined,
): number {
  return section.skills.reduce((sum, skill) => sum + usageOf(usage, skill.id).leveledPicks, 0);
}

export interface SkillLocation {
  group: SkillGroupView;
  section: SkillSectionView;
  skill: SkillItemView;
}

export function allSkills(taxonomy: SkillTaxonomyView): SkillLocation[] {
  return taxonomy.groups.flatMap((group) =>
    group.sections.flatMap((section) => section.skills.map((skill) => ({ group, section, skill }))),
  );
}

export function locateSkill(
  taxonomy: SkillTaxonomyView | undefined,
  skillId: string,
): SkillLocation | undefined {
  return taxonomy ? allSkills(taxonomy).find((entry) => entry.skill.id === skillId) : undefined;
}

export function isSkillArchived({ group, skill }: Pick<SkillLocation, 'group' | 'skill'>): boolean {
  return skill.archived || group.archived;
}

/**
 * The backend's duplicate rule, checked before sending: a new Arabic label
 * may not fold to any skill's stored value, nor to another active skill's
 * Arabic label. The server stays the authority (409 SKILL_TAXONOMY_DUPLICATE).
 */
export function findDuplicateSkill(
  taxonomy: SkillTaxonomyView | undefined,
  arLabel: string,
  exceptSkillId?: string,
): SkillLocation | undefined {
  const wanted = normalizeSkillLabel(arLabel);
  if (!taxonomy || !wanted) return undefined;
  return allSkills(taxonomy).find(
    (entry) =>
      entry.skill.id !== exceptSkillId &&
      (normalizeSkillLabel(entry.skill.value) === wanted ||
        (!entry.skill.archived && normalizeSkillLabel(entry.skill.label.ar) === wanted)),
  );
}

export function whereIs({ group, section }: Pick<SkillLocation, 'group' | 'section'>): string {
  return section.title ? `${group.name.en} › ${section.title.en}` : group.name.en;
}

export function duplicateMessage(existing: SkillLocation): string {
  const where = whereIs(existing);
  return isSkillArchived(existing)
    ? `“${existing.skill.label.en}” already exists in ${where} but is archived. Restore it instead.`
    : `“${existing.skill.label.en}” already exists in ${where}.`;
}

/** Case-insensitive match on either label or the stored value. */
export function searchSkills(
  taxonomy: SkillTaxonomyView,
  query: string,
  includeArchived: boolean,
): SkillLocation[] {
  const needle = normalizeSkillLabel(query);
  if (!needle) return [];
  return allSkills(taxonomy).filter(
    (entry) =>
      (includeArchived || !isSkillArchived(entry)) &&
      [entry.skill.label.en, entry.skill.label.ar, entry.skill.value].some((text) =>
        normalizeSkillLabel(text).includes(needle),
      ),
  );
}

export interface TaxonomyTotals {
  groups: number;
  skills: number;
  archived: number;
}

export function taxonomyTotals(taxonomy: SkillTaxonomyView): TaxonomyTotals {
  const skills = allSkills(taxonomy);
  return {
    groups: taxonomy.groups.length,
    skills: skills.length,
    archived: skills.filter(isSkillArchived).length,
  };
}

export function groupSkillCount(group: SkillGroupView): number {
  return group.sections.reduce((sum, section) => sum + section.skills.length, 0);
}

function numberParam(params: Record<string, unknown> | undefined, key: string): number {
  const value = params?.[key];
  return typeof value === 'number' ? value : 0;
}

/** Copy for the taxonomy's 409s; anything else falls back to `errorText`. */
export function taxonomyErrorText(error: unknown, taxonomy?: SkillTaxonomyView): string {
  if (!(error instanceof ApiError)) return errorText(error);
  switch (error.code) {
    case ErrorCodes.SKILL_TAXONOMY_DUPLICATE: {
      const id = error.params?.existingSkillId;
      const existing = typeof id === 'string' ? locateSkill(taxonomy, id) : undefined;
      return existing
        ? duplicateMessage(existing)
        : 'A skill with this Arabic label already exists.';
    }
    case ErrorCodes.SKILL_IN_USE: {
      const counts = {
        talents: numberParam(error.params, 'talents'),
        roles: numberParam(error.params, 'roles'),
        leveledPicks: 0,
      };
      return `Still used by ${usageText(counts)}. Archive it instead, so stored picks keep their label.`;
    }
    case ErrorCodes.SKILL_TAXONOMY_NOT_EMPTY:
      return 'It still has items. Move or delete them first, or archive it.';
    case ErrorCodes.SKILL_TAXONOMY_STALE_ORDER:
      return 'Someone else changed this list. It has been reloaded; try the move again.';
    case ErrorCodes.NOT_FOUND:
      return 'It no longer exists. The list has been reloaded.';
    default:
      return errorText(error);
  }
}
