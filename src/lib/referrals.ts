import { ApiError } from './api';

// =============================================================================
// Talent referral program — admin side of docs/referral/CONTRACT.md (§1, §2, §7).
//
// The DTOs below are a LOCAL mirror of the contract. src/shared/** is a
// verbatim copy of ecc-backend/src/shared and must never be edited by hand;
// once the backend lands its referral DTOs there, add them to
// scripts/sync-shared.sh, run `yarn sync:shared`, and re-export from
// '@/shared' here so nothing else has to change.
// =============================================================================

export const ReferralCodeKindValues = ['PERSONAL', 'CAMPAIGN'] as const;
export type ReferralCodeKind = (typeof ReferralCodeKindValues)[number];

export const ReferralCodeStatusValues = ['ACTIVE', 'PAUSED', 'REVOKED'] as const;
export type ReferralCodeStatus = (typeof ReferralCodeStatusValues)[number];

export interface LocalizedMessage {
  en: string;
  ar: string;
}

/** §2 — GET/PUT /v1/admin/referrals/settings (the same object as /public/signup-config). */
export interface ReferralSettings {
  talentReferralRequired: boolean;
  referralsPaused: boolean;
  referralsPausedMessage: LocalizedMessage | null;
}

export type UpdateReferralSettingsInput = Partial<ReferralSettings>;

/** §7 — one row of GET /codes. */
export interface AdminReferralCode {
  id: string;
  code: string;
  displayCode: string;
  kind: ReferralCodeKind;
  status: ReferralCodeStatus;
  label: string | null;
  partnerName: string | null;
  ownerUserId: string | null;
  ownerName: string | null;
  maxUses: number;
  usesCount: number;
  qualifiedCount: number;
  flaggedCount: number;
  expiresAt: string | null;
  createdAt: string;
}

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
}

export type AdminReferralCodeList = CursorPage<AdminReferralCode>;

export interface ReferralCodeFilters {
  kind?: ReferralCodeKind;
  status?: ReferralCodeStatus;
  q?: string;
}

/** POST /codes — always creates a CAMPAIGN code. */
export interface CreateCampaignCodeInput {
  code?: string;
  label: string;
  partnerName?: string;
  maxUses: number;
  expiresAt?: string;
}

/**
 * PATCH /codes/:id. Personal codes accept only `status` and `maxUses`.
 * `null` clears an optional field (no end date, no partner).
 */
export interface UpdateReferralCodeInput {
  label?: string;
  partnerName?: string | null;
  maxUses?: number;
  expiresAt?: string | null;
  status?: Exclude<ReferralCodeStatus, 'REVOKED'>;
}

/** POST /codes/:id/revoke. */
export interface RevokeReferralCodeInput {
  suspendUsers: boolean;
  reason: string;
}

/**
 * POST /codes/:id/revoke answer. The backend suspends at most a batch of users per call;
 * `remaining` > 0 means call revoke again with the same body to continue.
 */
export interface RevokeReferralCodeResult {
  code: AdminReferralCode;
  suspended: number;
  remaining: number;
}

/** Safety cap on revoke calls in one go (the backend suspends up to 500 users per call). */
export const REVOKE_MAX_CALLS = 40;

/** One row of GET /codes/:id/redemptions, and of a user's invitees. */
export interface AdminReferralRedemption {
  id: string;
  userId: string;
  userName: string | null;
  email: string | null;
  redeemedAt: string;
  qualifiedAt: string | null;
  flagged: boolean;
  suspended: boolean;
}

export type AdminReferralRedemptionList = CursorPage<AdminReferralRedemption>;

/** POST /seat-grants — exactly one target. */
export type SeatGrantInput = { seats: number } & (
  { userId: string; allTalents?: never } | { allTalents: true; userId?: never }
);

/** GET /users/:userId. */
export interface AdminUserReferrals {
  code: AdminReferralCode | null;
  referredBy: {
    /** The inviter. Typed nullable defensively: a campaign code has no inviting user. */
    userId: string | null;
    name: string | null;
    codeId: string;
    kind: ReferralCodeKind;
  } | null;
  invitees: AdminReferralRedemption[];
}

export const ReferralErrorCodes = {
  REFERRAL_CODE_TAKEN: 'REFERRAL_CODE_TAKEN',
} as const;

// --- Bounds (§7) -------------------------------------------------------------

export const REFERRAL_MAX_USES_MIN = 1;
export const REFERRAL_MAX_USES_MAX = 100_000;
export const SEAT_GRANT_MIN = 1;
export const SEAT_GRANT_MAX = 50;
export const CAMPAIGN_CODE_MIN_LENGTH = 4;
export const CAMPAIGN_CODE_MAX_LENGTH = 24;
/** Personal codes start with 5 seats and earn up to 20; grants are uncapped. */
export const PERSONAL_SEATS_CAP = 20;
export const REFERRAL_LINK_BASE = 'https://on-set.app/i/';
/** Labels, partner names and the paused message: kept short for a phone screen. */
export const REFERRAL_TEXT_MAX_LENGTH = 120;
export const REFERRAL_PAUSED_MESSAGE_MAX_LENGTH = 280;
export const REFERRAL_LIST_PAGE_SIZE = 50;

// --- Codes (§1) --------------------------------------------------------------

const CAMPAIGN_CODE_PATTERN = /^[A-Z0-9-]+$/;
const ONSET_PREFIX = 'ONSET';

/** §1 normalisation: trim, upper-case, drop spaces/-/_, drop a leading ONSET. */
export function normalizeReferralCode(raw: string): string {
  const compact = raw
    .trim()
    .toUpperCase()
    .replace(/[\s_-]+/g, '');
  return compact.startsWith(ONSET_PREFIX) ? compact.slice(ONSET_PREFIX.length) : compact;
}

/** The share link for a stored (normalised) code. */
export function referralLink(code: string): string {
  return `${REFERRAL_LINK_BASE}${encodeURIComponent(code)}`;
}

/**
 * Checks an admin-typed campaign code the way the API will: 4–24 characters
 * of A–Z, 0–9 and `-` (case and surrounding spaces are forgiven), and
 * something left once normalised. Returns an error message, or null.
 */
export function campaignCodeProblem(raw: string): string | null {
  const typed = raw.trim().toUpperCase();
  if (typed.length < CAMPAIGN_CODE_MIN_LENGTH || typed.length > CAMPAIGN_CODE_MAX_LENGTH) {
    return `${CAMPAIGN_CODE_MIN_LENGTH}–${CAMPAIGN_CODE_MAX_LENGTH} characters`;
  }
  if (!CAMPAIGN_CODE_PATTERN.test(typed)) return 'Only letters A–Z, digits and “-”';
  if (normalizeReferralCode(typed).length === 0) return 'Pick a code with letters or digits';
  return null;
}

export function isCodeTaken(error: unknown): boolean {
  return error instanceof ApiError && error.code === ReferralErrorCodes.REFERRAL_CODE_TAKEN;
}

// --- Seats -------------------------------------------------------------------

export function seatsLeft(code: Pick<AdminReferralCode, 'maxUses' | 'usesCount'>): number {
  return Math.max(0, code.maxUses - code.usesCount);
}

export function seatsText(code: Pick<AdminReferralCode, 'maxUses' | 'usesCount'>): string {
  return `${code.usesCount} / ${code.maxUses}`;
}

/** An end date in the past (or now) means the code no longer admits anyone. */
export function isExpired(expiresAt: string | null, now: Date = new Date()): boolean {
  return expiresAt !== null && new Date(expiresAt).getTime() <= now.getTime();
}

/** What a code row is called: its label, its owner, or its code. */
export function codeTitle(
  code: Pick<AdminReferralCode, 'kind' | 'label' | 'ownerName' | 'displayCode'>,
): string {
  if (code.kind === 'PERSONAL') return code.ownerName ?? code.displayCode;
  return code.label ?? code.displayCode;
}

// --- Settings ----------------------------------------------------------------

/** One effect of a settings change the admin has to confirm before it is saved. */
export interface SettingsEffect {
  key: 'gateOn' | 'pause';
  title: string;
  detail: string;
}

export const GATE_ON_EFFECT: SettingsEffect = {
  key: 'gateOn',
  title: 'Talents will need a referral code to sign up',
  detail:
    'New talents without a valid code are refused. App builds released before the referral field cannot create talent accounts while this is on. Producers and agencies sign up as today, and existing talents keep working.',
};

export const PAUSE_EFFECT: SettingsEffect = {
  key: 'pause',
  title: 'New sign-ups by referral will stop',
  detail:
    'Every code is answered as paused and the app shows the paused message. While talents need a code, no new talent can sign up until you resume.',
};

/**
 * The confirmations a save needs: turning the gate ON and starting a pause.
 * Turning either OFF, or editing the message while already paused, needs none.
 */
export function settingsEffects(
  before: ReferralSettings,
  after: ReferralSettings,
): SettingsEffect[] {
  const effects: SettingsEffect[] = [];
  if (!before.talentReferralRequired && after.talentReferralRequired) effects.push(GATE_ON_EFFECT);
  if (!before.referralsPaused && after.referralsPaused) effects.push(PAUSE_EFFECT);
  return effects;
}

/** Form values for the paused message: both blank means "no message" (null). */
export function toPausedMessage(
  value: Partial<LocalizedMessage> | null | undefined,
): LocalizedMessage | null {
  const en = value?.en?.trim() ?? '';
  const ar = value?.ar?.trim() ?? '';
  return en || ar ? { en, ar } : null;
}

/** Only the fields that changed, so a save never rewrites what it did not touch. */
export function settingsPatch(
  before: ReferralSettings,
  after: ReferralSettings,
): UpdateReferralSettingsInput {
  const patch: UpdateReferralSettingsInput = {};
  if (before.talentReferralRequired !== after.talentReferralRequired) {
    patch.talentReferralRequired = after.talentReferralRequired;
  }
  if (before.referralsPaused !== after.referralsPaused)
    patch.referralsPaused = after.referralsPaused;
  const a = before.referralsPausedMessage;
  const b = after.referralsPausedMessage;
  if ((a?.en ?? null) !== (b?.en ?? null) || (a?.ar ?? null) !== (b?.ar ?? null)) {
    patch.referralsPausedMessage = b;
  }
  return patch;
}

// --- Dates -------------------------------------------------------------------

/**
 * A calendar day picked as an end date means "through that day": the code
 * stops at 23:59:59.999 local time on it.
 */
export function endOfDayIso(day: Date): string {
  const end = new Date(day);
  end.setHours(23, 59, 59, 999);
  return end.toISOString();
}
