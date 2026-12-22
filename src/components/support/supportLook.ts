import type { AdminSupportRequestView, SupportRequestStatus } from '@/shared';

/** antd Tag colours for a support request's status, as for the report queue. */
export const SUPPORT_STATUS_COLORS: Record<SupportRequestStatus, string> = {
  OPEN: 'processing',
  RESOLVED: 'success',
};

/** Who sent it: the name the account goes by, else its email, else its id. */
export function requesterLabel(request: Pick<AdminSupportRequestView, 'requester'>): string {
  const { requester } = request;
  return requester.name ?? requester.email ?? requester.userId;
}

/** Who resolved it: the admin's email, else their id; null once that admin is gone. */
export function resolverLabel(request: Pick<AdminSupportRequestView, 'resolvedBy'>): string {
  const { resolvedBy } = request;
  if (!resolvedBy) return 'a removed admin';
  return resolvedBy.email ?? resolvedBy.userId;
}
