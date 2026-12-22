import {
  AlertOutlined,
  ApartmentOutlined,
  AppstoreOutlined,
  AuditOutlined,
  BarChartOutlined,
  ControlOutlined,
  CustomerServiceOutlined,
  FileSearchOutlined,
  FlagOutlined,
  GiftOutlined,
  IdcardOutlined,
  StopOutlined,
  TagsOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import type { ReactNode } from 'react';

import { QUEUE_META } from '@/lib/queues';
import { ROUTES } from '@/lib/routes';
import { AdminQueueKeys, type AdminQueueKey, type AdminQueues } from '@/shared';

// Sidebar = the back-office surface in the order an operator works it:
// decide (Operate), understand (Insight), look things up (Records), and
// shape what the app offers (Configure).

export interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
  /** Queue whose counts badge this item. */
  queue?: AdminQueueKey;
  /** A plain open count on the queues read that badges this item (not a queue: no SLA). */
  openCount?: keyof Pick<AdminQueues, 'openSupportRequests'>;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const COMMAND_CENTER_PATH = ROUTES.COMMAND_CENTER;

const queueItem = (key: AdminQueueKey, icon: ReactNode): NavItem => ({
  href: QUEUE_META[key].route,
  label: QUEUE_META[key].label,
  icon,
  queue: key,
});

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Operate',
    items: [
      { href: COMMAND_CENTER_PATH, label: 'Command Center', icon: <ControlOutlined /> },
      queueItem(AdminQueueKeys.PROJECTS, <FileSearchOutlined />),
      queueItem(AdminQueueKeys.VERIFICATIONS, <IdcardOutlined />),
      queueItem(AdminQueueKeys.REPORTS, <FlagOutlined />),
      { href: ROUTES.TALENT_BLOCKS, label: 'Talent blocks', icon: <StopOutlined /> },
      queueItem(AdminQueueKeys.BOOKING_ATTENTION, <AlertOutlined />),
      // UX phase B8: the support inbox. Not a queue: no SLA or priority.
      {
        href: ROUTES.SUPPORT_REQUESTS,
        label: 'Support requests',
        icon: <CustomerServiceOutlined />,
        openCount: 'openSupportRequests',
      },
    ],
  },
  {
    label: 'Insight',
    items: [
      { href: ROUTES.INSIGHTS, label: 'Insights', icon: <BarChartOutlined /> },
      { href: ROUTES.TEAM, label: 'Team', icon: <TeamOutlined /> },
    ],
  },
  {
    label: 'Records',
    items: [
      { href: ROUTES.USERS, label: 'Users', icon: <UserOutlined /> },
      { href: ROUTES.AUDIT, label: 'Audit trail', icon: <AuditOutlined /> },
    ],
  },
  {
    label: 'Configure',
    items: [
      { href: ROUTES.SKILLS, label: 'Skills', icon: <TagsOutlined /> },
      { href: ROUTES.PRODUCER_ACCOUNT_TYPES, label: 'Producer types', icon: <ApartmentOutlined /> },
      { href: ROUTES.PROJECT_TYPES, label: 'Project types', icon: <AppstoreOutlined /> },
      { href: ROUTES.REFERRALS, label: 'Referrals', icon: <GiftOutlined /> },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export function isActiveNav(href: string, pathname: string | null): boolean {
  if (!pathname) return false;
  if (href === COMMAND_CENTER_PATH) return pathname === COMMAND_CENTER_PATH;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Group + item for the header slate ("OPERATE / REPORTS"). */
export function activeNav(pathname: string | null): { group: string; item: NavItem } | null {
  for (const group of NAV_GROUPS) {
    const item = group.items.find((i) => isActiveNav(i.href, pathname));
    if (item) return { group: group.label, item };
  }
  return null;
}
