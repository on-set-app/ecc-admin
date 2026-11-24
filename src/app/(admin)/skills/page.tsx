'use client';

import { Suspense } from 'react';

import { SkillsPage } from '@/components/skills/SkillsPage';

// useSearchParams (?group= and ?q= URL state) needs a Suspense boundary.
export default function Skills() {
  return (
    <Suspense>
      <SkillsPage />
    </Suspense>
  );
}
