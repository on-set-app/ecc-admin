import type { Dialect } from '@/shared';

// =============================================================================
// Enum → operator-facing label (QA 2026-11-02: tables and tags showed raw
// values like PENDING_REVIEW or OFF_PLATFORM_CONTACT). Explicit overrides for
// the values whose humanized form reads wrong; everything else is humanized
// ("PENDING_REVIEW" → "Pending review") so a new enum value never renders raw.
// =============================================================================

export const ENUM_LABELS: Readonly<Record<string, string>> = {
  // Verification kinds
  FILM_SYNDICATE: 'Film Syndicate licence',
  COMMERCIAL_REGISTRY: 'Commercial registry',
  PORTFOLIO_URL: 'Portfolio link',
  REFERENCE: 'Reference',
  NATIONAL_ID: 'National ID',
  PASSPORT: 'Passport',
  // Round 4 set 2: producer business verification
  TAX_ID: 'Tax ID',
  REPRESENTATIVE_ID: "Representative's ID",
  BUSINESS_LICENSE: 'Business licence',
  AGENCY_CREDENTIALS: 'Agency credentials',
  // Project types
  TV: 'TV',
  WEB: 'Web series',
  MUSIC_VIDEO: 'Music video',
  SHORT_FILM: 'Short film',
  // Report reasons
  OFF_PLATFORM_CONTACT: 'Off-platform contact',
  FAKE_PROFILE: 'Fake profile',
  MINOR_SAFETY: 'Minor safety',
  INAPPROPRIATE_CONTENT: 'Inappropriate content',
  // UX phase B8: the reasons only a general report takes
  SUSPICIOUS_CASTING: 'Suspicious casting',
  PRIVACY_CONCERN: 'Privacy concern',
  // Report subjects
  TALENT_PROFILE: 'Talent profile',
  PRODUCER_PROFILE: 'Producer profile',
  // UX phase B8: a report about no particular subject
  GENERAL: 'General concern',
  // Report actions
  DISMISS: 'Dismiss',
  RESOLVE_WARN: 'Warn',
  RESOLVE_HIDE_SUBJECT: 'Hide subject',
  // UX phase B3a: profile visibility
  VERIFIED_PRODUCERS: 'Verified producers only',
  // Booking-attention reasons
  MINOR_ROLE: 'Role for under-18s',
  // Pay
  PAID: 'Paid',
  UNPAID: 'Unpaid',
  DEFERRED: 'Deferred pay',
  BARTER: 'Barter',
};

/** "PENDING_REVIEW" → "Pending review". */
export function humanizeEnum(value: string): string {
  const words = value.toLowerCase().split('_').filter(Boolean);
  if (words.length === 0) return value;
  const sentence = words.join(' ');
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

/**
 * Dialects (production round 2, decision 12). Their own map rather than
 * ENUM_LABELS: OTHER collides with other enums, and typing it against the
 * shared Dialect union makes a new dialect a compile error until labelled.
 */
export const DIALECT_LABELS: Readonly<Record<Dialect, string>> = {
  EGYPTIAN: 'Egyptian (Cairene)',
  SAIDI: 'Saidi',
  ALEXANDRIAN: 'Alexandrian',
  CANAL: 'Canal cities',
  FELLAHI: 'Delta countryside',
  BEDOUIN: 'Bedouin',
  NUBIAN: 'Nubian',
  KHALEEJI: 'Gulf',
  LEVANTINE: 'Levantine',
  IRAQI: 'Iraqi',
  MAGHREBI: 'Maghrebi',
  SUDANESE: 'Sudanese',
  MSA: 'Modern Standard Arabic',
  OTHER: 'Other dialect',
};

/** Label for a stored dialect; an unknown value is humanized, never raw. */
export function dialectLabel(value: string): string {
  return DIALECT_LABELS[value as Dialect] ?? humanizeEnum(value);
}

export function enumLabel(value: string | null | undefined): string {
  if (!value) return '—';
  return ENUM_LABELS[value] ?? humanizeEnum(value);
}

/** antd Select options for an enum value list, labelled. */
export function enumOptions<T extends string>(
  values: readonly T[],
): Array<{ value: T; label: string }> {
  return values.map((value) => ({ value, label: enumLabel(value) }));
}

const REGION_NAMES = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });

/**
 * "Egypt (EG)" for an ISO 3166-1 alpha-2 code (UX phase B3b: a producer's
 * country); the code alone when it has no English name.
 */
export function countryLabel(code: string): string {
  let name: string | undefined;
  try {
    name = REGION_NAMES.of(code);
  } catch {
    name = undefined;
  }
  return name && name !== code ? `${name} (${code})` : code;
}
