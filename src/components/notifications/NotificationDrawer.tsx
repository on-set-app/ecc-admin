'use client';

import { CloseOutlined } from '@ant-design/icons';
import { Button, Drawer } from 'antd';
import Link from 'next/link';
import { useState } from 'react';

import { useQueuesQuery } from '@/api/metrics';
import { ActivityRow } from '@/components/activity/ActivityRow';
import { Stagger, StaggerItem } from '@/components/motion';
import { isUnread, itemsForTab, NotificationTabs, type NotificationTab } from '@/lib/notifications';
import { QUEUE_META, summarizeNeedsYou } from '@/lib/queues';
import { ROUTES } from '@/lib/routes';

import styles from './NotificationDrawer.module.css';
import type { NotificationFeed } from './useNotifications';

const DRAWER_WIDTH = 420;

const TABS: { key: NotificationTab; label: string }[] = [
  { key: NotificationTabs.ALL, label: 'All' },
  { key: NotificationTabs.PROJECTS, label: 'Projects' },
  { key: NotificationTabs.REPORTS, label: 'Reports' },
  { key: NotificationTabs.VERIFICATIONS, label: 'Verifications' },
];

interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
  feed: NotificationFeed;
}

export function NotificationDrawer({ open, onClose, feed }: NotificationDrawerProps) {
  const [tab, setTab] = useState<NotificationTab>(NotificationTabs.ALL);
  const visible = itemsForTab(feed.items, tab);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      placement="right"
      size={DRAWER_WIDTH}
      destroyOnHidden
      closable={false}
      title={null}
      classNames={{ body: styles.body }}
      styles={{ body: { padding: 0 } }}
      aria-label="Notifications"
    >
      <header className={styles.head}>
        <div>
          <h2 className={styles.title}>Notifications</h2>
          <p className={`${styles.subtitle} slate-caps`}>
            {feed.unreadCount > 0 ? `${feed.unreadCount} unread` : 'All caught up'}
          </p>
        </div>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
          <CloseOutlined />
        </button>
      </header>

      <NeedsYouBanner onNavigate={onClose} />

      {/* Filters, not tabs: toggle buttons keep the keyboard model simple. */}
      <div className={styles.tabs} role="group" aria-label="Filter notifications">
        {TABS.map((t) => {
          const count = itemsForTab(feed.items, t.key).length;
          const selected = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              aria-pressed={selected}
              className={styles.tab}
              onClick={() => setTab(t.key)}
            >
              {t.label}
              <span className={`${styles.tabCount} slate-caps`}>{count}</span>
            </button>
          );
        })}
      </div>

      <div className={styles.list}>
        {feed.isError && !feed.items.length ? (
          <div className={styles.empty}>
            <p>Couldn’t load notifications.</p>
            <Button size="small" onClick={feed.refetch}>
              Retry
            </Button>
          </div>
        ) : visible.length === 0 ? (
          <div className={styles.empty}>
            <p>{feed.isLoading ? 'Loading…' : 'Nothing new here.'}</p>
          </div>
        ) : (
          <Stagger as="ul" className={styles.items} delay={0.08}>
            {visible.map((item) => (
              <StaggerItem as="li" key={item.id}>
                <ActivityRow
                  item={item}
                  unread={isUnread(item, feed.lastSeenAt)}
                  onNavigate={onClose}
                />
              </StaggerItem>
            ))}
          </Stagger>
        )}
      </div>

      <footer className={styles.foot}>
        <Button type="text" onClick={feed.markAllRead} disabled={feed.unreadCount === 0}>
          Mark all as read
        </Button>
        <Link href={ROUTES.COMMAND_CENTER} className={styles.footLink} onClick={onClose}>
          Command Center →
        </Link>
      </footer>
    </Drawer>
  );
}

/** Overdue / at-risk counts across the queues, with a jump to the worst one. */
function NeedsYouBanner({ onNavigate }: { onNavigate: () => void }) {
  const queues = useQueuesQuery();
  if (!queues.data) return null;
  const summary = summarizeNeedsYou(queues.data.queues);
  if (!summary.focus) {
    return (
      <section className={styles.banner} data-tone="calm" aria-label="Needs you">
        <div>
          <p className={styles.bannerTitle}>Nothing overdue</p>
          <p className={styles.bannerDetail}>
            {summary.open > 0 ? `${summary.open} waiting, all within SLA` : 'Every queue is clear'}
          </p>
        </div>
      </section>
    );
  }
  const focus = QUEUE_META[summary.focus];
  const detail = [
    summary.overdue > 0 ? `${summary.overdue} overdue` : null,
    summary.atRisk > 0 ? `${summary.atRisk} at risk` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <section className={styles.banner} data-tone="alert" aria-label="Needs you">
      <div>
        <p className={styles.bannerTitle}>Needs you</p>
        <p className={styles.bannerDetail}>
          {detail} — worst in {focus.label}
        </p>
      </div>
      <Link href={focus.route} onClick={onNavigate} className={styles.bannerAction}>
        Review
      </Link>
    </section>
  );
}
