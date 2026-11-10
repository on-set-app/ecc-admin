import { subjectPath } from '@/lib/routes';
import {
  ActivityKinds,
  NOTIFYING_ACTIVITY_KINDS,
  REPORT_PRIORITY_URGENT,
  type ActivityItem,
  type ActivityKind,
  type AdminDecisionAction,
} from '@/shared';

// =============================================================================
// Activity feed → human sentences. Pure, so every phrasing is pinned by tests.
// Sentences come back as parts so the UI can set names in a heavier weight
// without any HTML string building.
// =============================================================================

export interface SentencePart {
  text: string;
  /** A name or title: rendered in the row-title weight. */
  strong?: boolean;
  /** Came from the API (names, titles — often Arabic): render bidi-isolated. */
  isolate?: boolean;
}

export interface ActivitySentence {
  parts: SentencePart[];
  /** Plain-text version (aria-label, tests). */
  text: string;
  /** Where clicking the item goes, if the subject has a page. */
  href: string | null;
}

/** An API-sourced name or title. */
const strong = (text: string): SentencePart => ({ text, strong: true, isolate: true });
/** Fixed English wording. */
const plain = (text: string): SentencePart => ({ text });
/** API-sourced detail in the regular weight. */
const detail = (text: string): SentencePart => ({ text, isolate: true });

/** Audit action → what the admin did, phrased to precede the target. */
const ADMIN_ACTION_VERBS: Record<AdminDecisionAction, string> = {
  'admin.project_approve': 'approved',
  'admin.project_reject': 'sent back',
  'admin.verification_approve': 'verified',
  'admin.verification_reject': 'declined the verification of',
  'report.dismiss': 'dismissed a report on',
  'report.resolve_warn': 'warned over a report on',
  'report.resolve_hide_subject': 'hid after a report:',
  'admin.booking_attention_resolve': 'resolved the booking flag on',
  'admin.content_hide': 'hid',
  'admin.content_unhide': 'restored visibility of',
  'admin.user_suspend': 'suspended',
  'admin.user_unsuspend': 'lifted the suspension of',
  'admin.user_restore': 'restored',
};

function adminVerb(action: string | null): string {
  if (!action) return 'acted on';
  const known = ADMIN_ACTION_VERBS[action as AdminDecisionAction];
  if (known) return known;
  // Unknown audit action: "admin.role_close" → "role close on".
  const bare = action
    .replace(/^[a-z]+\./, '')
    .replace(/_/g, ' ')
    .trim();
  return bare ? `${bare} on` : 'acted on';
}

export function activityHref(subject: ActivityItem['subject']): string | null {
  return subject ? subjectPath(subject.type, subject.id) : null;
}

function sentenceParts(item: ActivityItem): SentencePart[] {
  const actor = item.actor?.trim() || null;
  const target = item.target?.trim() || null;
  switch (item.kind) {
    case ActivityKinds.TALENT_JOINED:
      return [actor ? strong(actor) : plain('New talent'), plain(' joined as talent')];
    case ActivityKinds.PRODUCER_JOINED:
      return [actor ? strong(actor) : plain('A new producer'), plain(' joined as a producer')];
    case ActivityKinds.PROJECT_SUBMITTED:
      return [
        actor ? strong(actor) : plain('A producer'),
        plain(' submitted '),
        target ? strong(target) : plain('a project'),
        plain(' for review'),
      ];
    case ActivityKinds.PROJECT_PUBLISHED:
      return [target ? strong(target) : plain('A project'), plain(' went live')];
    case ActivityKinds.APPLICATION:
      return [
        actor ? strong(actor) : plain('Someone'),
        plain(' applied for '),
        target ? strong(target) : plain('a role'),
      ];
    case ActivityKinds.BOOKING_ACCEPTED:
      return [
        actor ? strong(actor) : plain('Talent'),
        plain(' accepted a booking'),
        ...(target ? [plain(' on '), strong(target)] : []),
      ];
    case ActivityKinds.REPORT_FILED: {
      const urgent = item.tag?.toUpperCase() === REPORT_PRIORITY_URGENT;
      return [
        actor ? strong(actor) : plain('Someone'),
        plain(urgent ? ' filed an urgent report on ' : ' reported '),
        target ? strong(target) : plain('content'),
      ];
    }
    case ActivityKinds.VERIFICATION_SUBMITTED:
      return [
        actor ? strong(actor) : plain('Someone'),
        plain(' asked to be verified'),
        ...(target ? [plain(' · '), detail(target)] : []),
      ];
    case ActivityKinds.ADMIN_ACTION:
      return [
        actor ? strong(actor) : plain('An admin'),
        plain(` ${adminVerb(item.action)} `),
        target ? strong(target) : plain('an item'),
      ];
    default:
      return [actor ? strong(actor) : plain('Something happened')];
  }
}

export function describeActivity(item: ActivityItem): ActivitySentence {
  const parts = sentenceParts(item);
  return {
    parts,
    text: parts.map((p) => p.text).join(''),
    href: activityHref(item.subject),
  };
}

export function isNotifyingKind(kind: ActivityKind): boolean {
  return NOTIFYING_ACTIVITY_KINDS.includes(kind);
}

/** True for URGENT reports: the only feed tag worth a tally badge. */
export function isUrgentItem(item: Pick<ActivityItem, 'kind' | 'tag'>): boolean {
  return (
    item.kind === ActivityKinds.REPORT_FILED && item.tag?.toUpperCase() === REPORT_PRIORITY_URGENT
  );
}

/**
 * Ids present now that were not in the previous poll. The first load has no
 * "previous", so nothing counts as new (no slide-in wash on page open).
 */
export function newActivityIds(
  previousIds: ReadonlySet<string> | null,
  items: readonly Pick<ActivityItem, 'id'>[],
): Set<string> {
  if (!previousIds) return new Set();
  return new Set(items.filter((i) => !previousIds.has(i.id)).map((i) => i.id));
}
