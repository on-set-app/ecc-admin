'use client';

import { Suspense } from 'react';

import { ReferralCodeDetailPage } from '@/components/referrals/ReferralCodeDetailPage';

// useSearchParams (the ?code= lookup hint) needs a Suspense boundary.
export default function ReferralCode() {
  return (
    <Suspense>
      <ReferralCodeDetailPage />
    </Suspense>
  );
}
