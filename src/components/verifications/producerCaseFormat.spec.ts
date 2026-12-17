import { describe, expect, it } from 'vitest';

import { PRODUCER_REQUIRED_KINDS } from '@/shared';

import {
  formatTaxIdNumber,
  missingRequirementLabels,
  producerStateText,
} from './producerCaseFormat';

describe('missingRequirementLabels', () => {
  it('names only the ID as missing for each account type (owner, 2026-12-17)', () => {
    expect(missingRequirementLabels(['REPRESENTATIVE_ID'], 'COMPANY')).toEqual([
      "Representative's ID",
    ]);
    expect(missingRequirementLabels(['NATIONAL_ID'], 'INDIVIDUAL')).toEqual(['National ID']);
  });

  it('reads the labels from PRODUCER_REQUIRED_KINDS', () => {
    for (const entityType of ['COMPANY', 'INDIVIDUAL'] as const) {
      const required = PRODUCER_REQUIRED_KINDS[entityType];
      expect(missingRequirementLabels(required.flat(), entityType)).toHaveLength(required.length);
    }
  });

  it('still lists kinds that match no requirement, or with no entity type', () => {
    // An optional document is never in missingKinds; if one arrives it is listed alone.
    expect(
      missingRequirementLabels(['COMMERCIAL_REGISTRY', 'TAX_ID', 'REPRESENTATIVE_ID'], 'COMPANY'),
    ).toEqual(["Representative's ID", 'Commercial registry', 'Tax ID']);
    expect(missingRequirementLabels(['NATIONAL_ID', 'PASSPORT'], 'INDIVIDUAL')).toEqual([
      'National ID',
      'Passport',
    ]);
    expect(missingRequirementLabels(['PASSPORT'], 'COMPANY')).toEqual(['Passport']);
    expect(missingRequirementLabels(['NATIONAL_ID', 'PASSPORT'], null)).toEqual([
      'National ID',
      'Passport',
    ]);
    expect(missingRequirementLabels([], 'COMPANY')).toEqual([]);
  });
});

describe('formatTaxIdNumber', () => {
  it('prints the stored nine digits as 123-456-789', () => {
    expect(formatTaxIdNumber('123456789')).toBe('123-456-789');
  });

  it('leaves anything else as stored', () => {
    expect(formatTaxIdNumber('12345')).toBe('12345');
  });
});

describe('producerStateText', () => {
  it('reads as a phrase', () => {
    expect(producerStateText('PENDING')).toBe('Verification pending');
    expect(producerStateText('NOT_SUBMITTED')).toBe('Verification not submitted');
  });
});
