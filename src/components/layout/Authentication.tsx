'use client';

import { Spin } from 'antd';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useSyncExternalStore, type ReactNode } from 'react';

import { useSessionStore } from '@/stores/session';

// Client-side gate for everything under the (admin) route group. The real
// enforcement is the API's RolesGuard (403 for non-admins); this just keeps
// a signed-out browser out of the shell and remembers where it was going.
export const LOGIN_PATH = '/login';

const subscribeHydration = (onChange: () => void) =>
  useSessionStore.persist.onFinishHydration(onChange);
const getHydrated = () => useSessionStore.persist.hasHydrated();
const getServerHydrated = () => false;

export function Authentication({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const session = useSessionStore((s) => s.session);
  const hydrated = useSyncExternalStore(subscribeHydration, getHydrated, getServerHydrated);

  const isAdmin = session?.user.role === 'ADMIN';

  useEffect(() => {
    if (!hydrated || isAdmin) return;
    const next = pathname && pathname !== LOGIN_PATH ? `?next=${encodeURIComponent(pathname)}` : '';
    router.replace(`${LOGIN_PATH}${next}`);
  }, [hydrated, isAdmin, pathname, router]);

  if (!hydrated) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }
  if (!isAdmin) return null;
  return <>{children}</>;
}
