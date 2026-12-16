import { describe, expect, it } from 'vitest';

import { ApiError } from '@/lib/api';
import type { AdminVerificationView, VerificationKind } from '@/shared';

import {
  ALREADY_DECIDED_COPY,
  approveInputFor,
  decidedByLabel,
  DECISION_BLOCKED_COPY,
  decisionAvailability,
  isFiledByProducer,
  referenceNumberUse,
  verificationDecisionErrorMessage,
} from './decisions';

const PRODUCER_PROFILE = {
  kind: 'PRODUCER',
  id: 'pp-1',
  displayName: 'Nile Films',
  photoUrl: null,
  dob: null,
  entityType: 'INDIVIDUAL',
  verificationSummary: null,
  accountGroup: 'INDEPENDENT',
  accountTypeKey: 'PRODUCER',
  contactName: null,
  jobTitle: null,
} as const;
const TALENT_PROFILE = {
  kind: 'TALENT',
  id: 'tp-1',
  displayName: 'Mona',
  photoUrl: null,
  dob: '1995-05-05',
  entityType: null,
  verificationSummary: null,
  accountGroup: null,
  accountTypeKey: null,
  contactName: null,
  jobTitle: null,
} as const;

function row(overrides: Partial<AdminVerificationView>): AdminVerificationView {
  return {
    id: 'v1',
    kind: 'NATIONAL_ID',
    status: 'PENDING',
    provider: 'MANUAL',
    providerEnvironment: null,
    providerStatus: null,
    profile: PRODUCER_PROFILE,
    ...overrides,
  } as AdminVerificationView;
}

describe('decisionAvailability', () => {
  it('offers both decisions on a pending manual row', () => {
    expect(decisionAvailability(row({}))).toEqual({
      show: true,
      canApprove: true,
      canReject: true,
      approveBlockedReason: null,
    });
  });

  it('offers nothing once a row is decided', () => {
    expect(decisionAvailability(row({ status: 'APPROVED' })).show).toBe(false);
    expect(decisionAvailability(row({ status: 'REJECTED' })).show).toBe(false);
  });

  it("keeps Approve disabled on a producer's Didit row until Didit passes it live", () => {
    const awaiting = decisionAvailability(
      row({ provider: 'DIDIT', providerEnvironment: 'live', providerStatus: 'In Review' }),
    );
    expect(awaiting).toEqual({
      show: true,
      canApprove: false,
      canReject: true,
      approveBlockedReason: DECISION_BLOCKED_COPY.AWAITING_PASS,
    });

    const passed = decisionAvailability(
      row({ provider: 'DIDIT', providerEnvironment: 'live', providerStatus: 'Approved' }),
    );
    expect(passed.canApprove).toBe(true);
    expect(passed.approveBlockedReason).toBeNull();
  });

  it('never lets a sandbox pass verify a producer, but lets it be rejected', () => {
    const sandbox = decisionAvailability(
      row({ provider: 'DIDIT', providerEnvironment: 'sandbox', providerStatus: 'Approved' }),
    );
    expect(sandbox.canApprove).toBe(false);
    expect(sandbox.canReject).toBe(true);
    expect(sandbox.approveBlockedReason).toBe(DECISION_BLOCKED_COPY.SANDBOX);
  });

  it("leaves a talent's Didit row to Didit", () => {
    expect(
      decisionAvailability(
        row({
          provider: 'DIDIT',
          providerEnvironment: 'live',
          providerStatus: 'Approved',
          profile: TALENT_PROFILE,
        }),
      ).show,
    ).toBe(false);
  });
});

describe('isFiledByProducer', () => {
  it('follows the backend: company kinds always, personal IDs by profile', () => {
    expect(isFiledByProducer({ kind: 'TAX_ID', profile: null })).toBe(true);
    expect(isFiledByProducer({ kind: 'REPRESENTATIVE_ID', profile: TALENT_PROFILE })).toBe(true);
    expect(isFiledByProducer({ kind: 'NATIONAL_ID', profile: PRODUCER_PROFILE })).toBe(true);
    expect(isFiledByProducer({ kind: 'PASSPORT', profile: TALENT_PROFILE })).toBe(false);
    expect(isFiledByProducer({ kind: 'PASSPORT', profile: null })).toBe(false);
  });
});

describe('reference numbers', () => {
  it('has no reference number on a personal ID, a public one on licences', () => {
    const personal: VerificationKind[] = ['NATIONAL_ID', 'PASSPORT', 'REPRESENTATIVE_ID'];
    for (const kind of personal) expect(referenceNumberUse(kind)).toBe('none');
    for (const kind of ['COMMERCIAL_REGISTRY', 'FILM_SYNDICATE', 'BUSINESS_LICENSE'] as const) {
      expect(referenceNumberUse(kind)).toBe('public');
    }
    for (const kind of ['TAX_ID', 'AGENCY_CREDENTIALS', 'PORTFOLIO_URL'] as const) {
      expect(referenceNumberUse(kind)).toBe('private');
    }
  });

  it('never sends a reference number for a personal-ID kind (the API refuses it)', () => {
    expect(approveInputFor('NATIONAL_ID', { referenceNumber: '29501011234567' })).toEqual({});
    expect(approveInputFor('PASSPORT', { referenceNumber: 'A1234567' })).toEqual({});
    expect(approveInputFor('REPRESENTATIVE_ID', { referenceNumber: '123' })).toEqual({});
  });

  it('sends a trimmed reference number elsewhere, and none when blank', () => {
    expect(approveInputFor('COMMERCIAL_REGISTRY', { referenceNumber: '  CR-4471 ' })).toEqual({
      referenceNumber: 'CR-4471',
    });
    expect(approveInputFor('COMMERCIAL_REGISTRY', { referenceNumber: '   ' })).toEqual({});
    expect(approveInputFor('TAX_ID', {})).toEqual({});
    expect(approveInputFor('TAX_ID', undefined)).toEqual({});
  });
});

describe('verificationDecisionErrorMessage', () => {
  it('names the race only for VERIFICATION_NOT_PENDING', () => {
    expect(
      verificationDecisionErrorMessage(
        new ApiError(409, 'VERIFICATION_NOT_PENDING', 'Verification already decided'),
      ),
    ).toBe(ALREADY_DECIDED_COPY);
  });

  it("passes the Didit guard's own reason through", () => {
    const reason = 'Wait until Didit has passed this identity check before approving it.';
    expect(verificationDecisionErrorMessage(new ApiError(409, 'HTTP_409', reason))).toBe(reason);
  });
});

describe('decidedByLabel', () => {
  const reviewer = { userId: 'adm-1', email: 'ops@on-set.app', fullName: 'Ops Admin' };

  it("names the admin who decided a producer's Didit row, not Didit", () => {
    expect(decidedByLabel({ provider: 'DIDIT', reviewer })).toBe('ops@on-set.app');
    expect(decidedByLabel({ provider: 'DIDIT', reviewer: { ...reviewer, email: null } })).toBe(
      'Ops Admin',
    );
    expect(
      decidedByLabel({
        provider: 'DIDIT',
        reviewer: { userId: 'adm-1', email: null, fullName: null },
      }),
    ).toBe('adm-1');
  });

  it('falls back to Didit only when no admin decided', () => {
    expect(decidedByLabel({ provider: 'DIDIT', reviewer: null })).toBe('Didit');
    expect(decidedByLabel({ provider: 'MANUAL', reviewer: null })).toBe('an admin');
    expect(decidedByLabel({ provider: 'MANUAL', reviewer })).toBe('ops@on-set.app');
  });
});
