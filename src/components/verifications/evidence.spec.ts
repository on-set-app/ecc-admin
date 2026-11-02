import { describe, expect, it } from 'vitest';

import type { AdminVerificationView } from '@/shared';

import { evidenceLabel } from './evidence';

const base = {
  documentUrl: null,
  hasDocument: false,
  documentDeletedAt: null,
} as Pick<AdminVerificationView, 'documentUrl' | 'hasDocument' | 'documentDeletedAt'>;

describe('evidenceLabel', () => {
  it('calls a portfolio link a link, never a stored document', () => {
    expect(
      evidenceLabel({
        ...base,
        kind: 'PORTFOLIO_URL',
        documentUrl: 'https://x.example',
      } as AdminVerificationView),
    ).toEqual({ text: 'link', present: true });
  });

  it('reports a scan, a destroyed scan and nothing distinctly', () => {
    expect(
      evidenceLabel({ ...base, kind: 'NATIONAL_ID', hasDocument: true } as AdminVerificationView),
    ).toEqual({ text: 'document', present: true });
    expect(
      evidenceLabel({
        ...base,
        kind: 'NATIONAL_ID',
        documentDeletedAt: '2026-10-01T00:00:00.000Z',
      } as AdminVerificationView),
    ).toEqual({ text: 'destroyed', present: false });
    expect(evidenceLabel({ ...base, kind: 'PASSPORT' } as AdminVerificationView)).toEqual({
      text: 'none',
      present: false,
    });
  });
});
