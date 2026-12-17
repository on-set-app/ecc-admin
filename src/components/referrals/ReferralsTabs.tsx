'use client';

import { Segmented } from 'antd';
import { usePathname, useRouter } from 'next/navigation';

import { ROUTES } from '@/lib/routes';

const TABS = [
  { value: ROUTES.REFERRALS, label: 'Codes' },
  { value: ROUTES.REFERRAL_SEAT_GRANTS, label: 'Seat grants' },
  { value: ROUTES.REFERRAL_SETTINGS, label: 'Settings' },
];

/** Which tab a referrals path belongs to: a code's page sits under Codes. */
export function activeReferralsTab(pathname: string | null): string {
  if (pathname?.startsWith(ROUTES.REFERRAL_SEAT_GRANTS)) return ROUTES.REFERRAL_SEAT_GRANTS;
  if (pathname?.startsWith(ROUTES.REFERRAL_SETTINGS)) return ROUTES.REFERRAL_SETTINGS;
  return ROUTES.REFERRALS;
}

/** The Referrals section's own navigation: Codes · Seat grants · Settings. */
export function ReferralsTabs() {
  const pathname = usePathname();
  const router = useRouter();
  return (
    <nav aria-label="Referrals">
      <Segmented
        value={activeReferralsTab(pathname)}
        options={TABS}
        onChange={(value) => router.push(value)}
      />
    </nav>
  );
}
