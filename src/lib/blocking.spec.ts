import { describe, expect, it } from 'vitest';

import { ReportSourceValues } from '@/shared';
import { BlockReasonValues } from '@/shared/taxonomy/block-reasons';

import {
  blockReasonOptions,
  blockReasonText,
  cascadeSummary,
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

describe('cascadeSummary', () => {
  const NONE = {
    withdrawnApplications: 0,
    declinedBookings: 0,
    declinedInvitations: 0,
    closedThreads: 0,
    cancelledBookings: 0,
  };

  it('says what the block undid, skipping what it did not touch', () => {
    expect(
      cascadeSummary({ ...NONE, withdrawnApplications: 2, declinedBookings: 1, closedThreads: 1 }),
    ).toEqual(['2 applications withdrawn', '1 booking declined', '1 thread closed']);
    expect(cascadeSummary({ ...NONE, declinedInvitations: 3 })).toEqual(['3 invitations declined']);
  });

  it('counts the confirmed bookings a block cancelled, after the declined offers', () => {
    expect(cascadeSummary({ ...NONE, declinedBookings: 1, cancelledBookings: 1 })).toEqual([
      '1 booking declined',
      '1 confirmed booking cancelled',
    ]);
    expect(cascadeSummary({ ...NONE, cancelledBookings: 2 })).toEqual([
      '2 confirmed bookings cancelled',
    ]);
  });

  it('is empty when the block found nothing to undo', () => {
    expect(cascadeSummary(NONE)).toEqual([]);
  });

  it('is null for a block from before the counts were kept, never zeros', () => {
    expect(cascadeSummary(null)).toBeNull();
  });
});
