import type { ReportPriority, ReportStatus } from '@/shared';

/** antd Tag colours for the report queue and its drawer. */
export const PRIORITY_COLORS: Record<ReportPriority, string> = {
  NORMAL: 'default',
  HIGH: 'warning',
  URGENT: 'error',
};
export const STATUS_COLORS: Record<ReportStatus, string> = {
  OPEN: 'processing',
  REVIEWING: 'gold',
  RESOLVED: 'success',
  DISMISSED: 'default',
};
