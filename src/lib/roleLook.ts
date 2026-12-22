import { enumLabel } from '@/lib/labels';
import type { RoleView } from '@/shared';

type LookFields = Pick<RoleView, 'heightMinCm' | 'heightMaxCm' | 'weightMinKg' | 'weightMaxKg'> &
  Partial<Pick<RoleView, 'eyeColor' | 'hairColor' | 'build' | 'clothingSize'>>;

/** "170–185 cm", "≥ 170 cm", "≤ 80 kg", or null when neither side is set. */
export function formatRange(min: number | null, max: number | null, unit: string): string | null {
  if (min !== null && max !== null) return `${min}–${max} ${unit}`;
  if (min !== null) return `≥ ${min} ${unit}`;
  if (max !== null) return `≤ ${max} ${unit}`;
  return null;
}

/**
 * Production round 2 (decision 14): a role's optional height and weight
 * ranges on one line for the review table — "170–185 cm · ≤ 80 kg", or "—"
 * when the role asks for neither. UX phase B3a adds the look criteria a role
 * may set (null or absent = any): "Eyes: Brown · Hair: Black · Build:
 * Athletic · Size: M".
 */
export function formatRoleLook(role: LookFields): string {
  const parts = [
    formatRange(role.heightMinCm, role.heightMaxCm, 'cm'),
    formatRange(role.weightMinKg, role.weightMaxKg, 'kg'),
    role.eyeColor ? `Eyes: ${enumLabel(role.eyeColor)}` : null,
    role.hairColor ? `Hair: ${enumLabel(role.hairColor)}` : null,
    role.build ? `Build: ${enumLabel(role.build)}` : null,
    // Sizes are codes (XS … XXL): shown as they are.
    role.clothingSize ? `Size: ${role.clothingSize}` : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(' · ') : '—';
}
