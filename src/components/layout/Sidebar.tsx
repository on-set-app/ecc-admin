'use client';

import { MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons';
import { Layout, Tooltip } from 'antd';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useQueuesQuery } from '@/api/metrics';
import { findQueue, navBadge, openCountBadge } from '@/lib/queues';
import { ROUTES } from '@/lib/routes';

import styles from './AppShell.module.css';
import { FrameLogo } from './FrameLogo';
import { isActiveNav, NAV_GROUPS, type NavItem } from './navItems';

const EXPANDED_WIDTH = 248;
const RAIL_WIDTH = 72;

interface SidebarProps {
  collapsed: boolean;
  onCollapse: (collapsed: boolean) => void;
}

export function Sidebar({ collapsed, onCollapse }: SidebarProps) {
  const pathname = usePathname();
  const queues = useQueuesQuery();

  return (
    // QA 2026-11-02 (768 px): below lg the sidebar folds to an icon rail so
    // the content column keeps enough width for its tables.
    <Layout.Sider
      className={styles.sidebar}
      theme="light"
      width={EXPANDED_WIDTH}
      collapsedWidth={RAIL_WIDTH}
      collapsible
      collapsed={collapsed}
      onCollapse={onCollapse}
      breakpoint="lg"
      onBreakpoint={onCollapse}
      trigger={null}
    >
      <div className={styles.sidebarInner} data-collapsed={collapsed}>
        <Link href={ROUTES.COMMAND_CENTER} className={styles.brand}>
          <FrameLogo compact={collapsed} />
        </Link>

        <nav aria-label="Main" className={styles.nav}>
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className={styles.navGroup}>
              <div className={styles.navGroupLabel}>{collapsed ? '' : group.label}</div>
              <ul className={styles.navList}>
                {group.items.map((item) => (
                  <li key={item.href}>
                    <NavLink
                      item={item}
                      active={isActiveNav(item.href, pathname)}
                      collapsed={collapsed}
                      badge={
                        item.queue
                          ? navBadge(findQueue(queues.data?.queues, item.queue))
                          : item.openCount
                            ? openCountBadge(queues.data?.[item.openCount])
                            : null
                      }
                    />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <button
          type="button"
          className={styles.collapseButton}
          onClick={() => onCollapse(!collapsed)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
        >
          {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
          {!collapsed && <span>Collapse</span>}
        </button>
      </div>
    </Layout.Sider>
  );
}

interface NavLinkProps {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  badge: ReturnType<typeof navBadge>;
}

function NavLink({ item, active, collapsed, badge }: NavLinkProps) {
  const link = (
    <Link
      href={item.href}
      className={styles.navItem}
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed ? `${item.label}${badge ? `, ${badge.label}` : ''}` : undefined}
    >
      <span className={styles.navIcon} aria-hidden="true">
        {item.icon}
        {collapsed && badge && <span className={styles.navDot} data-tone={badge.tone} />}
      </span>
      {!collapsed && <span className={styles.navLabel}>{item.label}</span>}
      {!collapsed && badge && (
        <span className={styles.navBadge} data-tone={badge.tone}>
          <span aria-hidden="true">{badge.value}</span>
          <span className="sr-only">, {badge.label}</span>
        </span>
      )}
    </Link>
  );
  if (!collapsed) return link;
  return (
    <Tooltip title={badge ? `${item.label} · ${badge.label}` : item.label} placement="right">
      {link}
    </Tooltip>
  );
}
