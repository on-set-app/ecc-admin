'use client';

import { Spin } from 'antd';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useSyncExternalStore, type ReactNode } from 'react';

import { loginRedirectPath } from '@/lib/navigation';
import { useSessionStore } from '@/stores/session';

// Client-side gate for everything under the (admin) route group. The real
// enforcement is the API's RolesGuard (403 for non-admins); this just keeps
// a signed-out browser out of the shell and remembers where it was going.
export { LOGIN_PATH } from '@/lib/navigation';

const subscribeHydration = (onChange: () => void) =>
  useSessionStore.persist.onFinishHydration(onChange);
const getHydrated = () => useSessionStore.persist.hasHydrated();
const getServerHydrated = () => false;

/** The persisted session once it has loaded from storage (SSR: not yet). */
export function useHydratedAdminSession(): { hydrated: boolean; isAdmin: boolean } {
  const session = useSessionStore((s) => s.session);
  const hydrated = useSyncExternalStore(subscribeHydration, getHydrated, getServerHydrated);
  return { hydrated, isAdmin: session?.user.role === 'ADMIN' };
}

export function Authentication({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { hydrated, isAdmin } = useHydratedAdminSession();

  useEffect(() => {
    if (!hydrated || isAdmin) return;
    // Read the query off window: useSearchParams would force a Suspense
    // boundary around every admin page for a value used once, here.
    router.replace(loginRedirectPath(pathname, window.location.search));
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
