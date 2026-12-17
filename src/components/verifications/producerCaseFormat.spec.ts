import { describe, expect, it } from 'vitest';

import {
  formatTaxIdNumber,
  missingRequirementLabels,
  producerStateText,
} from './producerCaseFormat';

describe('missingRequirementLabels', () => {
  it("reads an individual's ID requirement as one of two kinds", () => {
    expect(missingRequirementLabels(['NATIONAL_ID', 'PASSPORT'], 'INDIVIDUAL')).toEqual([
      'National ID or Passport',
    ]);
  });

  it("lists each of a company's unmet requirements", () => {
    expect(
      missingRequirementLabels(['COMMERCIAL_REGISTRY', 'TAX_ID', 'REPRESENTATIVE_ID'], 'COMPANY'),
    ).toEqual(['Commercial registry', 'Tax ID', "Representative's ID"]);
    expect(missingRequirementLabels(['TAX_ID'], 'COMPANY')).toEqual(['Tax ID']);
  });

  it('still lists kinds that match no requirement, or with no entity type', () => {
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
