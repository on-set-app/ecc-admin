'use client';

import { Suspense } from 'react';

import { TalentBlocksPage } from '@/components/talent-blocks/TalentBlocksPage';

// useSearchParams (filters and page in the URL) needs a Suspense boundary.
export default function TalentBlocks() {
  return (
    <Suspense>
      <TalentBlocksPage />
    </Suspense>
  );
}
