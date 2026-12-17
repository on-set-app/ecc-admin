import { describe, expect, it } from 'vitest';

import { ApiError } from './api';
import {
  campaignCodeProblem,
  codeTitle,
  endOfDayIso,
  GATE_ON_EFFECT,
  isCodeTaken,
  isExpired,
  normalizeReferralCode,
  PAUSE_EFFECT,
  referralLink,
  seatsLeft,
  seatsText,
  settingsEffects,
  settingsPatch,
  toPausedMessage,
  type ReferralSettings,
} from './referrals';

const OFF: ReferralSettings = {
  talentReferralRequired: false,
  referralsPaused: false,
  referralsPausedMessage: null,
};

describe('normalizeReferralCode (contract §1)', () => {
  it.each([
    ['onset-7kq4 m2xa', '7KQ4M2XA'],
    ['ONSET-7KQ4M2XA', '7KQ4M2XA'],
    ['AUC-THEATRE', 'AUCTHEATRE'],
    ['  auc_theatre ', 'AUCTHEATRE'],
    ['7KQ4M2XA', '7KQ4M2XA'],
  ])('%s → %s', (raw, normalized) => {
    expect(normalizeReferralCode(raw)).toBe(normalized);
  });

  it('builds the share link from the stored code', () => {
    expect(referralLink('AUCTHEATRE')).toBe('https://on-set.app/i/AUCTHEATRE');
  });
});

describe('campaignCodeProblem', () => {
  it('accepts 4–24 characters of A–Z, 0–9 and -, forgiving case and padding', () => {
    expect(campaignCodeProblem('AUC-THEATRE')).toBeNull();
    expect(campaignCodeProblem(' auc-theatre ')).toBeNull();
    expect(campaignCodeProblem('ABCD')).toBeNull();
    expect(campaignCodeProblem('A'.repeat(24))).toBeNull();
  });

  it('refuses wrong lengths, other characters, and codes that normalise to nothing', () => {
    expect(campaignCodeProblem('ABC')).toBe('4–24 characters');
    expect(campaignCodeProblem('A'.repeat(25))).toBe('4–24 characters');
    expect(campaignCodeProblem('AUC THEATRE')).toMatch(/Only letters/);
    expect(campaignCodeProblem('AUC_THEATRE')).toMatch(/Only letters/);
    expect(campaignCodeProblem('ONSET')).toMatch(/letters or digits/);
    expect(campaignCodeProblem('----')).toMatch(/letters or digits/);
  });
});

describe('isCodeTaken', () => {
  it('matches only the REFERRAL_CODE_TAKEN error code', () => {
    expect(isCodeTaken(new ApiError(409, 'REFERRAL_CODE_TAKEN', 'Taken'))).toBe(true);
    expect(isCodeTaken(new ApiError(409, 'CONFLICT', 'Conflict'))).toBe(false);
    expect(isCodeTaken(new Error('REFERRAL_CODE_TAKEN'))).toBe(false);
  });
});

describe('seats and dates', () => {
  it('counts seats', () => {
    expect(seatsLeft({ maxUses: 5, usesCount: 2 })).toBe(3);
    expect(seatsLeft({ maxUses: 5, usesCount: 7 })).toBe(0);
    expect(seatsText({ maxUses: 5, usesCount: 2 })).toBe('2 / 5');
  });

  it('treats a past end date as expired and no end date as open', () => {
    const now = new Date('2026-12-16T12:00:00.000Z');
    expect(isExpired(null, now)).toBe(false);
    expect(isExpired('2026-12-16T11:59:59.000Z', now)).toBe(true);
    expect(isExpired('2026-12-17T00:00:00.000Z', now)).toBe(false);
  });

  it('ends a picked day at its last local millisecond', () => {
    const iso = endOfDayIso(new Date(2027, 0, 31, 9, 30));
    const end = new Date(iso);
    expect([end.getFullYear(), end.getMonth(), end.getDate()]).toEqual([2027, 0, 31]);
    expect([end.getHours(), end.getMinutes(), end.getSeconds(), end.getMilliseconds()]).toEqual([
      23, 59, 59, 999,
    ]);
  });

  it('names a code by owner (personal) or label (campaign)', () => {
    const base = { displayCode: 'ONSET-7KQ4M2XA', label: null, ownerName: null };
    expect(codeTitle({ ...base, kind: 'PERSONAL', ownerName: 'Mona' })).toBe('Mona');
    expect(codeTitle({ ...base, kind: 'PERSONAL' })).toBe('ONSET-7KQ4M2XA');
    expect(codeTitle({ ...base, kind: 'CAMPAIGN', label: 'AUC theatre' })).toBe('AUC theatre');
  });
});

describe('settingsEffects', () => {
  it('asks to confirm turning the gate on and starting a pause', () => {
    expect(settingsEffects(OFF, { ...OFF, talentReferralRequired: true })).toEqual([
      GATE_ON_EFFECT,
    ]);
    expect(settingsEffects(OFF, { ...OFF, referralsPaused: true })).toEqual([PAUSE_EFFECT]);
    expect(
      settingsEffects(OFF, { ...OFF, talentReferralRequired: true, referralsPaused: true }),
    ).toEqual([GATE_ON_EFFECT, PAUSE_EFFECT]);
  });

  it('needs no confirmation to turn things off or to edit the message while paused', () => {
    const on = { ...OFF, talentReferralRequired: true, referralsPaused: true };
    expect(settingsEffects(on, OFF)).toEqual([]);
    expect(
      settingsEffects(on, { ...on, referralsPausedMessage: { en: 'Back soon', ar: 'راجعين' } }),
    ).toEqual([]);
  });

  it('says that old app builds cannot create talent accounts while the gate is on', () => {
    expect(GATE_ON_EFFECT.detail).toMatch(/cannot create talent accounts/);
  });
});

describe('settingsPatch and toPausedMessage', () => {
  it('sends only what changed', () => {
    expect(settingsPatch(OFF, OFF)).toEqual({});
    expect(settingsPatch(OFF, { ...OFF, referralsPaused: true })).toEqual({
      referralsPaused: true,
    });
    const message = { en: 'Back soon', ar: 'راجعين قريب' };
    expect(settingsPatch(OFF, { ...OFF, referralsPausedMessage: message })).toEqual({
      referralsPausedMessage: message,
    });
    expect(settingsPatch({ ...OFF, referralsPausedMessage: message }, OFF)).toEqual({
      referralsPausedMessage: null,
    });
  });

  it('trims the message and treats two blanks as no message', () => {
    expect(toPausedMessage({ en: '  ', ar: '' })).toBeNull();
    expect(toPausedMessage(undefined)).toBeNull();
    expect(toPausedMessage({ en: ' Back soon ', ar: ' راجعين ' })).toEqual({
      en: 'Back soon',
      ar: 'راجعين',
    });
  });
});
