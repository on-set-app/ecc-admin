'use client';

import { DownOutlined, LogoutOutlined, MutedOutlined, SoundOutlined } from '@ant-design/icons';
import { Dropdown, Segmented, Tooltip, type MenuProps } from 'antd';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

import { useLogoutMutation, useMeQuery } from '@/api/auth';
import { useSoundStore } from '@/lib/sound';
import { ThemeModes, useThemeStore, type ThemeMode } from '@/stores/theme';

import styles from './AppShell.module.css';
import { LOGIN_PATH } from './Authentication';

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: ThemeModes.AUTO, label: 'Auto' },
  { value: ThemeModes.LIGHT, label: 'Light' },
  { value: ThemeModes.DARK, label: 'Dark' },
];

export function ThemeSwitch() {
  const mode = useThemeStore((s) => s.mode);
  const setMode = useThemeStore((s) => s.setMode);
  return (
    <Segmented<ThemeMode>
      size="small"
      shape="round"
      aria-label="Theme"
      className={styles.themeSwitch}
      value={mode}
      onChange={setMode}
      options={THEME_OPTIONS}
    />
  );
}

export function SoundToggle() {
  const enabled = useSoundStore((s) => s.soundEnabled);
  const toggle = useSoundStore((s) => s.toggleSound);
  const label = enabled ? 'Sound on' : 'Sound off';
  return (
    <Tooltip title={enabled ? 'Mute sounds' : 'Turn sounds on'}>
      <button
        type="button"
        className={styles.iconButton}
        onClick={toggle}
        aria-pressed={enabled}
        aria-label={label}
      >
        {enabled ? <SoundOutlined /> : <MutedOutlined />}
      </button>
    </Tooltip>
  );
}

const SIGN_OUT_KEY = 'sign-out';
const THEME_KEY_PREFIX = 'theme:';

interface AccountMenuProps {
  /** Small screens: the theme switch lives in this menu instead of the header. */
  includeTheme: boolean;
}

export function AccountMenu({ includeTheme }: AccountMenuProps) {
  const router = useRouter();
  const me = useMeQuery();
  const logoutMutation = useLogoutMutation();
  const mode = useThemeStore((s) => s.mode);
  const setMode = useThemeStore((s) => s.setMode);
  const email = me.data?.email ?? '';
  const initial = email.charAt(0).toUpperCase() || '·';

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

  const items: MenuProps['items'] = [
    {
      key: 'who',
      type: 'group',
      label: <span className="slate-caps">Signed in as</span>,
      children: [{ key: 'email', label: email || '—', disabled: true }],
    },
    ...(includeTheme
      ? [
          { type: 'divider' as const },
          {
            key: 'theme',
            type: 'group' as const,
            label: <span className="slate-caps">Theme</span>,
            children: THEME_OPTIONS.map((o) => ({
              key: `${THEME_KEY_PREFIX}${o.value}`,
              label: o.value === mode ? `${o.label} ✓` : o.label,
            })),
          },
        ]
      : []),
    { type: 'divider' },
    { key: SIGN_OUT_KEY, label: 'Sign out', icon: <LogoutOutlined />, danger: true },
  ];

  const onClick: MenuProps['onClick'] = ({ key }) => {
    if (key === SIGN_OUT_KEY) return onLogout();
    if (key.startsWith(THEME_KEY_PREFIX)) setMode(key.slice(THEME_KEY_PREFIX.length) as ThemeMode);
  };

  return (
    <Dropdown menu={{ items, onClick }} trigger={['click']} placement="bottomRight">
      <button type="button" className={styles.account} aria-label={`Account menu for ${email}`}>
        <span className={styles.avatar} aria-hidden="true">
          {initial}
        </span>
        <span className={styles.accountEmail}>{email}</span>
        <DownOutlined className={styles.accountChevron} aria-hidden="true" />
      </button>
    </Dropdown>
  );
}
