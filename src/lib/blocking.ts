import { ReportSources, type AdminReportView, type ReportSource } from '@/shared';
import type { AdminTalentBlockCascade } from '@/shared/dto/admin-talent-block';
import { BLOCK_REASON_META, blockReasonLabel } from '@/shared/taxonomy/block-reasons';

import { enumLabel } from './labels';
import { ROUTES } from './routes';

// =============================================================================
// Round 4 set 3 blocking, for moderation: why a talent blocked a producer,
// and whether a report came from a block. Reason labels come from the shared
// block reasons. The stored reason is free text (the owner's list has changed
// before), so one this build does not know shows as the stored text.
// =============================================================================

export const NO_BLOCK_REASON = 'No reason given';

export function blockReasonText(reason: string | null | undefined): string {
  return reason ? blockReasonLabel(reason, 'en') : NO_BLOCK_REASON;
}

/** antd Select options: the shared reasons, in the app's picker order. */
export function blockReasonOptions(): Array<{ value: string; label: string }> {
  return BLOCK_REASON_META.map((meta) => ({ value: meta.value, label: meta.label.en }));
}

export const REPORT_SOURCE_LABELS: Readonly<Record<ReportSource, string>> = {
  DIRECT: 'Direct report',
  BLOCK: 'From a block',
};

export function reportSourceLabel(source: string): string {
  return REPORT_SOURCE_LABELS[source as ReportSource] ?? enumLabel(source);
}

/**
 * Whether a report carries a block's details. A block files a BLOCK report,
 * or, when the talent already had an undecided report on the producer, fills
 * in that report's blockReason and raises it, leaving it DIRECT.
 */
export function hasBlockDetails(report: Pick<AdminReportView, 'source' | 'blockReason'>): boolean {
  return report.source === ReportSources.Block || report.blockReason !== null;
}

/** URL parameters of the talent-blocks list page (its filters and page). */
export const TalentBlockParams = {
  REASON: 'reason',
  TALENT: 'talentId',
  PRODUCER: 'producerId',
  PAGE: 'page',
} as const;

/** The talent-blocks list narrowed to one producer (a producer PROFILE id). */
export function producerBlocksPath(producerId: string): string {
  const params = new URLSearchParams({ [TalentBlockParams.PRODUCER]: producerId });
  return `${ROUTES.TALENT_BLOCKS}?${params.toString()}`;
}

/** What a block undid, in this order: [count field, noun, what happened to it]. */
const CASCADE_PARTS: ReadonlyArray<[keyof AdminTalentBlockCascade, string, string]> = [
  ['withdrawnApplications', 'application', 'withdrawn'],
  ['declinedBookings', 'booking', 'declined'],
  // Round 4 simplification 02: ACCEPTED bookings the block cancelled.
  ['cancelledBookings', 'confirmed booking', 'cancelled'],
  ['declinedInvitations', 'invitation', 'declined'],
  ['closedThreads', 'thread', 'closed'],
];

export const CASCADE_NOT_RECORDED = 'Not recorded';
export const CASCADE_NOTHING = 'Nothing to undo';

/**
 * What a block undid ("2 applications withdrawn", …), totalled over repeat
 * blocks of the pair; what it did not touch is left out. Empty when it found
 * nothing; null for a block made before the counts were kept (not zeros).
 */
export function cascadeSummary(cascade: AdminTalentBlockCascade | null): string[] | null {
  if (!cascade) return null;
  return CASCADE_PARTS.filter(([field]) => cascade[field] > 0).map(
    ([field, noun, done]) => `${cascade[field]} ${noun}${cascade[field] === 1 ? '' : 's'} ${done}`,
  );
}
