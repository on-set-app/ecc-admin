import type { AdminVerificationView } from '@/shared';

// =============================================================================
// Round 4 set 2: a producer's verification is a case of several documents
// (registry, tax ID, representative's ID, …) judged together. The queue keeps
// one person's documents side by side instead of scattering them through the
// oldest-first list.
// =============================================================================

export interface VerificationGroup {
  /** The applicant's user id. */
  key: string;
  /** In the order the API sent them (oldest first). */
  rows: AdminVerificationView[];
}

/**
 * One group per applicant, ordered by each applicant's first (oldest) row, so
 * whoever has waited longest still comes first.
 */
export function groupByApplicant(rows: readonly AdminVerificationView[]): VerificationGroup[] {
  const groups = new Map<string, VerificationGroup>();
  for (const row of rows) {
    const key = row.applicant.userId;
    const group = groups.get(key);
    if (group) group.rows.push(row);
    else groups.set(key, { key, rows: [row] });
  }
  return [...groups.values()];
}

/**
 * Row id → rowSpan for the merged applicant cell: the group's size on its first
 * row, 0 (cell not rendered) on the others.
 */
export function groupRowSpans(groups: readonly VerificationGroup[]): Map<string, number> {
  const spans = new Map<string, number>();
  for (const group of groups) {
    group.rows.forEach((row, i) => spans.set(row.id, i === 0 ? group.rows.length : 0));
  }
  return spans;
}
