'use client';

import {
  AlertOutlined,
  AuditOutlined,
  FileSearchOutlined,
  FlagOutlined,
  IdcardOutlined,
  LogoutOutlined,
  MoonOutlined,
  SunOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Button, Layout, Menu, Space, Tooltip, Typography } from 'antd';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import toast from 'react-hot-toast';

import { useLogoutMutation, useMeQuery } from '@/api/auth';
import { useResolvedTheme, useThemeStore } from '@/stores/theme';

import { LOGIN_PATH } from './Authentication';

const { Header, Sider, Content } = Layout;

// Sidebar = the MVP surface, in the order an operator works it.
export const NAV_ITEMS = [
  { key: '/projects', label: 'Project review', icon: <FileSearchOutlined /> },
  { key: '/verifications', label: 'Verifications', icon: <IdcardOutlined /> },
  { key: '/reports', label: 'Reports', icon: <FlagOutlined /> },
  { key: '/users', label: 'Users', icon: <UserOutlined /> },
  { key: '/bookings-attention', label: 'Bookings attention', icon: <AlertOutlined /> },
  { key: '/audit', label: 'Audit trail', icon: <AuditOutlined /> },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const dark = useResolvedTheme() === 'dark';
  const setMode = useThemeStore((s) => s.setMode);
  const toggleDark = () => setMode(dark ? 'light' : 'dark');
  const me = useMeQuery();
  const logoutMutation = useLogoutMutation();

  const selectedKey = NAV_ITEMS.find((item) => pathname?.startsWith(item.key))?.key;

  const onLogout = () =>
    toast
      .promise(logoutMutation.mutateAsync(), {
        loading: 'Signing out…',
        success: 'Signed out',
        error: 'Sign-out failed',
      })
      .finally(() => router.replace(LOGIN_PATH))
      // The local session is cleared even when the revoke call fails (offline);
      // the toast already told the operator, so nothing is left unhandled.
      .catch(() => undefined);

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {/* QA 2026-11-02 (768 px): collapse the sider below lg so the content
          column keeps enough width for its tables. */}
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        breakpoint="lg"
        onBreakpoint={setCollapsed}
        width={220}
      >
        <div className="flex h-14 items-center px-4">
          <Typography.Text strong className="!text-white">
            {collapsed ? 'OS' : 'ON-SET Back-office'}
          </Typography.Text>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={selectedKey ? [selectedKey] : []}
          items={NAV_ITEMS.map((item) => ({
            key: item.key,
            icon: item.icon,
            label: <Link href={item.key}>{item.label}</Link>,
          }))}
        />
      </Sider>
      <Layout>
        <Header className="flex items-center justify-end gap-3 !px-4">
          <Space size="middle">
            <Typography.Text className="!text-white/80">{me.data?.email ?? ''}</Typography.Text>
            <Tooltip title={dark ? 'Light mode' : 'Dark mode'}>
              <Button
                type="text"
                icon={dark ? <SunOutlined /> : <MoonOutlined />}
                onClick={toggleDark}
                className="!text-white"
                aria-label="Toggle dark mode"
              />
            </Tooltip>
            <Button
              type="text"
              icon={<LogoutOutlined />}
              onClick={onLogout}
              loading={logoutMutation.isPending}
              className="!text-white"
            >
              Sign out
            </Button>
          </Space>
        </Header>
        <Content className="min-w-0 p-4 lg:p-6">{children}</Content>
      </Layout>
    </Layout>
  );
}
