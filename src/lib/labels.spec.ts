import { describe, expect, it } from 'vitest';

import {
  countryLabel,
  DIALECT_LABELS,
  dialectLabel,
  ENUM_LABELS,
  enumLabel,
  enumOptions,
  humanizeEnum,
} from './labels';
import { DialectValues, VerificationKindValues } from '@/shared';

describe('enumLabel', () => {
  it('humanizes a plain enum value', () => {
    expect(enumLabel('PENDING_REVIEW')).toBe('Pending review');
    expect(humanizeEnum('URGENT')).toBe('Urgent');
  });

  it('uses the explicit label where humanizing reads wrong', () => {
    expect(enumLabel('NATIONAL_ID')).toBe('National ID');
    expect(enumLabel('PORTFOLIO_URL')).toBe('Portfolio link');
    expect(enumLabel('OFF_PLATFORM_CONTACT')).toBe('Off-platform contact');
  });

  it('labels every verification kind explicitly, including the round 4 set 2 ones', () => {
    for (const kind of VerificationKindValues) expect(ENUM_LABELS[kind]).toBeDefined();
    expect(enumLabel('TAX_ID')).toBe('Tax ID');
    expect(enumLabel('REPRESENTATIVE_ID')).toBe("Representative's ID");
    expect(enumLabel('BUSINESS_LICENSE')).toBe('Business licence');
    expect(enumLabel('AGENCY_CREDENTIALS')).toBe('Agency credentials');
  });

  it('labels the general report and its two reasons (UX phase B8)', () => {
    expect(enumLabel('GENERAL')).toBe('General concern');
    expect(enumLabel('SUSPICIOUS_CASTING')).toBe('Suspicious casting');
    expect(enumLabel('PRIVACY_CONCERN')).toBe('Privacy concern');
  });

  it('labels the new profile visibility (UX phase B3a)', () => {
    expect(enumLabel('VERIFIED_PRODUCERS')).toBe('Verified producers only');
    // The old value an admin read can still carry, as stored.
    expect(enumLabel('APPLICATIONS_ONLY')).toBe('Applications only');
  });

  it('renders a dash for a missing value', () => {
    expect(enumLabel(null)).toBe('—');
  });

  it('builds labelled select options', () => {
    expect(enumOptions(['OPEN', 'REVIEWING'] as const)).toEqual([
      { value: 'OPEN', label: 'Open' },
      { value: 'REVIEWING', label: 'Reviewing' },
    ]);
  });
});

describe('dialectLabel', () => {
  it('labels every dialect, including the round-2 ones', () => {
    expect(Object.keys(DIALECT_LABELS).sort()).toEqual([...DialectValues].sort());
    expect(dialectLabel('SAIDI')).toBe('Saidi');
    expect(dialectLabel('CANAL')).toBe('Canal cities');
    expect(dialectLabel('MSA')).toBe('Modern Standard Arabic');
  });

  it('humanizes a value it does not know instead of printing it raw', () => {
    expect(dialectLabel('NEW_DIALECT')).toBe('New dialect');
  });
});

describe('countryLabel', () => {
  it('names a country by its code, and keeps a code it cannot name', () => {
    expect(countryLabel('EG')).toBe('Egypt (EG)');
    expect(countryLabel('AE')).toBe('United Arab Emirates (AE)');
    expect(countryLabel('XX')).toBe('XX');
  });
});
