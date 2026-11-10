'use client';

import { BellOutlined } from '@ant-design/icons';
import { Grid, Layout, Tooltip } from 'antd';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';

import { NotificationDrawer } from '@/components/notifications/NotificationDrawer';
import {
  useNotificationChime,
  useNotificationFeed,
} from '@/components/notifications/useNotifications';
import { playCue, SoundCues } from '@/lib/sound';

import styles from './AppShell.module.css';
import { AccountMenu, SoundToggle, ThemeSwitch } from './HeaderControls';
import { LivePill } from './LivePill';
import { activeNav } from './navItems';
import { Sidebar } from './Sidebar';

export { NAV_ITEMS, NAV_GROUPS } from './navItems';

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const screens = Grid.useBreakpoint();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const feed = useNotificationFeed();
  useNotificationChime();

  const current = activeNav(pathname);
  // Until antd has measured (first client render) assume a wide screen.
  const wide = screens.md ?? true;

  const openDrawer = () => {
    playCue(SoundCues.TICK);
    setDrawerOpen(true);
  };
  const closeDrawer = () => {
    playCue(SoundCues.TICK);
    setDrawerOpen(false);
  };

  return (
    <Layout className={styles.shell}>
      <Sidebar collapsed={collapsed} onCollapse={setCollapsed} />
      <Layout className={styles.main}>
        <header className={styles.header}>
          <div className={`${styles.crumb} slate-caps`} aria-label="Location">
            {current && (
              <>
                <span className={styles.crumbGroup}>{current.group}</span>
                <span className={styles.crumbSep} aria-hidden="true">
                  /
                </span>
                <span className={styles.crumbPage}>{current.item.label}</span>
              </>
            )}
          </div>

          <div className={styles.tools}>
            <LivePill />
            <Tooltip title="Notifications">
              <button
                type="button"
                className={styles.iconButton}
                onClick={openDrawer}
                aria-haspopup="dialog"
                aria-label={
                  feed.unreadCount > 0
                    ? `Notifications, ${feed.unreadCount} unread`
                    : 'Notifications'
                }
              >
                <BellOutlined />
                {feed.unreadCount > 0 && <span className={styles.bellDot} aria-hidden="true" />}
              </button>
            </Tooltip>
            <SoundToggle />
            {wide && <ThemeSwitch />}
            <AccountMenu includeTheme={!wide} />
          </div>
        </header>

        <main className={styles.content}>{children}</main>
      </Layout>

      <NotificationDrawer open={drawerOpen} onClose={closeDrawer} feed={feed} />
    </Layout>
  );
}
