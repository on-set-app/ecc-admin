'use client';

import { Suspense } from 'react';

import { TeamPage } from '@/components/team/TeamPage';

// useSearchParams (the ?range= URL state) needs a Suspense boundary.
export default function Team() {
  return (
    <Suspense>
      <TeamPage />
    </Suspense>
  );
}
