import { isVerificationLinkKind, type AdminVerificationView } from '@/shared';

/** What the queue's Document column says: a link is not a stored document. */
export function evidenceLabel(v: AdminVerificationView): { text: string; present: boolean } {
  if (v.provider === 'DIDIT')
    return { text: v.providerEnvironment === 'sandbox' ? 'Didit · test' : 'Didit', present: true };
  if (isVerificationLinkKind(v.kind)) {
    return v.documentUrl ? { text: 'link', present: true } : { text: 'no link', present: false };
  }
  if (v.documentDeletedAt) return { text: 'destroyed', present: false };
  return v.hasDocument || v.documentUrl
    ? { text: 'document', present: true }
    : { text: 'none', present: false };
}
