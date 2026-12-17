import { Typography } from 'antd';

import { CASCADE_NOT_RECORDED, CASCADE_NOTHING, cascadeSummary } from '@/lib/blocking';
import type { AdminTalentBlockCascade } from '@/shared/dto/admin-talent-block';

const TOTALS_HINT = 'Totals over every block of this pair since this one was made.';
const NOT_RECORDED_HINT = 'Blocked before these counts were kept.';

/** A block row's "what it undid": applications, bookings, invitations and threads. */
export function BlockCascade({ cascade }: { cascade: AdminTalentBlockCascade | null }) {
  const parts = cascadeSummary(cascade);
  if (parts === null || parts.length === 0) {
    return (
      <Typography.Text
        type="secondary"
        data-testid="block-cascade"
        title={parts === null ? NOT_RECORDED_HINT : TOTALS_HINT}
      >
        {parts === null ? CASCADE_NOT_RECORDED : CASCADE_NOTHING}
      </Typography.Text>
    );
  }
  return (
    <ul className="m-0 list-none p-0" data-testid="block-cascade" title={TOTALS_HINT}>
      {parts.map((part) => (
        <li key={part}>{part}</li>
      ))}
    </ul>
  );
}
