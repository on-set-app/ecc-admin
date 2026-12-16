import { describe, expect, it } from 'vitest';

import { ReportSourceValues } from '@/shared';
import { BlockReasonValues } from '@/shared/taxonomy/block-reasons';

import {
  blockReasonOptions,
  blockReasonText,
  hasBlockDetails,
  NO_BLOCK_REASON,
  producerBlocksPath,
  REPORT_SOURCE_LABELS,
  reportSourceLabel,
} from './blocking';

describe('blockReasonText', () => {
  it('labels a known reason from the shared block reasons', () => {
    expect(blockReasonText('HARASSMENT')).toBe('Harassment or abuse');
    expect(blockReasonText('UNSAFE')).toBe("I didn't feel safe");
    expect(blockReasonText('OTHER')).toBe('Something else');
  });

  it('shows a reason this build does not know as the raw stored text', () => {
    expect(blockReasonText('RUDE_ON_SET')).toBe('RUDE_ON_SET');
  });

  it('says when the block gave no reason', () => {
    expect(blockReasonText(null)).toBe(NO_BLOCK_REASON);
    expect(blockReasonText('')).toBe(NO_BLOCK_REASON);
  });
});

describe('blockReasonOptions', () => {
  it('offers every shared reason, in the picker order, labelled', () => {
    const options = blockReasonOptions();
    expect(options.map((o) => o.value)).toEqual([...BlockReasonValues]);
    expect(options[0]).toEqual({ value: 'UNPROFESSIONAL', label: 'Unprofessional behaviour' });
  });
});

describe('reportSourceLabel', () => {
  it('labels every report source', () => {
    for (const source of ReportSourceValues) expect(REPORT_SOURCE_LABELS[source]).toBeDefined();
    expect(reportSourceLabel('DIRECT')).toBe('Direct report');
    expect(reportSourceLabel('BLOCK')).toBe('From a block');
  });

  it('humanizes a source it does not know', () => {
    expect(reportSourceLabel('AUTO_FLAG')).toBe('Auto flag');
  });
});

describe('hasBlockDetails', () => {
  it('is true for a report a block filed, even one with no reason', () => {
    expect(hasBlockDetails({ source: 'BLOCK', blockReason: 'HARASSMENT' })).toBe(true);
    expect(hasBlockDetails({ source: 'BLOCK', blockReason: null })).toBe(true);
  });

  it('is true for a direct report a later block matched (the block fills its reason)', () => {
    expect(hasBlockDetails({ source: 'DIRECT', blockReason: 'HARASSMENT' })).toBe(true);
  });

  it('is false for a direct report no block matched', () => {
    expect(hasBlockDetails({ source: 'DIRECT', blockReason: null })).toBe(false);
  });
});

describe('producerBlocksPath', () => {
  it("links to one producer's blocks, encoding the id", () => {
    expect(producerBlocksPath('pp-nile')).toBe('/talent-blocks?producerId=pp-nile');
    expect(producerBlocksPath('a&b')).toBe('/talent-blocks?producerId=a%26b');
  });
});
