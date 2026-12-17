'use client';

import { Suspense } from 'react';

import { ReferralCodesPage } from '@/components/referrals/ReferralCodesPage';

// useSearchParams (?kind= ?status= ?q= URL state) needs a Suspense boundary.
export default function Referrals() {
  return (
    <Suspense>
      <ReferralCodesPage />
    </Suspense>
  );
}
