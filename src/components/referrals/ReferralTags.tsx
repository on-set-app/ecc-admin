import { Tag } from 'antd';

import { enumLabel } from '@/lib/labels';
import { isExpired, type AdminReferralCode, type ReferralCodeStatus } from '@/lib/referrals';

const STATUS_COLORS: Record<ReferralCodeStatus, string> = {
  ACTIVE: 'success',
  PAUSED: 'warning',
  REVOKED: 'error',
};

export function CodeStatusTag({ status }: { status: ReferralCodeStatus }) {
  return <Tag color={STATUS_COLORS[status]}>{enumLabel(status)}</Tag>;
}

/** Status, plus "Expired" / "Used up" when an active code admits no one anyway. */
export function CodeStateTags({
  code,
}: {
  code: Pick<AdminReferralCode, 'status' | 'expiresAt' | 'maxUses' | 'usesCount'>;
}) {
  return (
    <>
      <CodeStatusTag status={code.status} />
      {code.status === 'ACTIVE' && isExpired(code.expiresAt) && <Tag>Expired</Tag>}
      {code.status === 'ACTIVE' && code.usesCount >= code.maxUses && <Tag>Used up</Tag>}
    </>
  );
}

export function CodeKindTag({ kind }: { kind: AdminReferralCode['kind'] }) {
  return <Tag color={kind === 'CAMPAIGN' ? 'processing' : undefined}>{enumLabel(kind)}</Tag>;
}
