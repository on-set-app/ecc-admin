import type { ReactNode } from 'react';

import { AppShell } from '@/components/layout/AppShell';
import { Authentication } from '@/components/layout/Authentication';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Authentication>
      <AppShell>{children}</AppShell>
    </Authentication>
  );
}
