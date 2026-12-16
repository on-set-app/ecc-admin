import type { RoleView } from '@/shared';
import { CATEGORY_META, type CategoryMeta } from '@/shared/taxonomy/categories';

import { enumLabel } from './labels';

// =============================================================================
// Talent categories (round 4 set 3: nine types plus MODEL). Labels, blurbs and
// order all come from the shared CATEGORY_META, so a new type shows up here
// with the next `yarn sync:shared` instead of through a hand-kept list.
// =============================================================================

const META_BY_VALUE: ReadonlyMap<string, CategoryMeta> = new Map(
  CATEGORY_META.map((meta) => [meta.value, meta]),
);
const PICKER_POSITION: ReadonlyMap<string, number> = new Map(
  CATEGORY_META.map((meta, index) => [meta.value, index]),
);

/** English label; a value this build does not know is humanized, never raw. */
export function talentCategoryLabel(value: string): string {
  return META_BY_VALUE.get(value)?.label.en ?? enumLabel(value);
}

/** One-line English description (e.g. MODEL: "Modeling, kind not chosen yet"). */
export function talentCategoryBlurb(value: string): string | null {
  return META_BY_VALUE.get(value)?.blurb.en ?? null;
}

/** Picker order (MODEL after the nine types), unknown values last as given, no repeats. */
export function sortTalentCategories(values: readonly string[]): string[] {
  const unique = [...new Set(values)];
  const position = (value: string) => PICKER_POSITION.get(value) ?? CATEGORY_META.length;
  // Array.prototype.sort is stable, so unknown values keep their order.
  return unique.sort((a, b) => position(a) - position(b));
}

/** A role's categories; `category` alone on a role written before multi-category targeting. */
export function roleCategories(role: Pick<RoleView, 'category' | 'categories'>): string[] {
  return role.categories.length > 0 ? [...role.categories] : [role.category];
}
