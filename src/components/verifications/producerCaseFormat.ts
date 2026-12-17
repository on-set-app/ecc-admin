import { enumLabel } from '@/lib/labels';
import {
  EGYPT_TAX_ID_DIGITS,
  PRODUCER_REQUIRED_KINDS,
  type ProducerEntityType,
  type ProducerVerificationState,
  type VerificationKind,
} from '@/shared';

// =============================================================================
// A producer's business verification "case" (round 4 set 2): every document
// the producer filed, judged together into one ProducerVerificationSummary.
// =============================================================================

export const PRODUCER_STATE_COLORS: Record<ProducerVerificationState, string> = {
  APPROVED: 'success',
  PENDING: 'processing',
  REJECTED: 'error',
  EXPIRED: 'warning',
  NOT_SUBMITTED: 'default',
};

/** "Verification pending", "Verification not submitted", … */
export function producerStateText(state: ProducerVerificationState): string {
  return `Verification ${enumLabel(state).toLowerCase()}`;
}

/**
 * `missingKinds` lists every kind that would meet each unmet requirement.
 * Since the owner's decision of 2026-12-17 a producer needs only the ID, so
 * it is at most ["REPRESENTATIVE_ID"] (company) or ["NATIONAL_ID"]
 * (individual); the registry, tax card, licence, agency credentials and
 * passport are optional and never listed. Read it back as requirements using
 * the entity type's PRODUCER_REQUIRED_KINDS (a requirement with several kinds
 * reads "A or B"); a kind that fits no requirement is listed alone.
 */
export function missingRequirementLabels(
  missingKinds: readonly VerificationKind[],
  entityType: ProducerEntityType | null,
): string[] {
  const remaining = new Set(missingKinds);
  const labels: string[] = [];
  if (entityType) {
    for (const requirement of PRODUCER_REQUIRED_KINDS[entityType]) {
      const unmet = (requirement as readonly VerificationKind[]).filter((k) => remaining.has(k));
      if (unmet.length === 0) continue;
      labels.push(unmet.map(enumLabel).join(' or '));
      unmet.forEach((k) => remaining.delete(k));
    }
  }
  for (const kind of missingKinds) if (remaining.has(kind)) labels.push(enumLabel(kind));
  return labels;
}

/** The stored nine digits in their printed form, 123-456-789; anything else as stored. */
export function formatTaxIdNumber(value: string): string {
  if (!new RegExp(`^\\d{${EGYPT_TAX_ID_DIGITS}}$`).test(value)) return value;
  return value.replace(/^(\d{3})(\d{3})(\d{3})$/, '$1-$2-$3');
}
