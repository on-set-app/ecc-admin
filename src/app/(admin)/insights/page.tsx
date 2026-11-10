'use client';

import { Suspense } from 'react';

import { InsightsPage } from '@/components/insights/InsightsPage';

// useSearchParams (the ?range= URL state) needs a Suspense boundary.
export default function Insights() {
  return (
    <Suspense>
      <InsightsPage />
    </Suspense>
  );
}
