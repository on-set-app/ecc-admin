'use client';

import {
  AuditOutlined,
  CheckCircleOutlined,
  FileSearchOutlined,
  FlagOutlined,
  IdcardOutlined,
  PlayCircleOutlined,
  SendOutlined,
  UserAddOutlined,
  VideoCameraAddOutlined,
} from '@ant-design/icons';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { Age } from '@/components/text/Age';
import { Bidi } from '@/components/text/Bidi';
import { describeActivity, isUrgentItem } from '@/lib/activity';
import { ActivityKinds, type ActivityItem, type ActivityKind } from '@/shared';

import styles from './ActivityRow.module.css';

const KIND_ICON: Record<ActivityKind, ReactNode> = {
  [ActivityKinds.TALENT_JOINED]: <UserAddOutlined />,
  [ActivityKinds.PRODUCER_JOINED]: <VideoCameraAddOutlined />,
  [ActivityKinds.PROJECT_SUBMITTED]: <FileSearchOutlined />,
  [ActivityKinds.PROJECT_PUBLISHED]: <PlayCircleOutlined />,
  [ActivityKinds.APPLICATION]: <SendOutlined />,
  [ActivityKinds.BOOKING_ACCEPTED]: <CheckCircleOutlined />,
  [ActivityKinds.REPORT_FILED]: <FlagOutlined />,
  [ActivityKinds.VERIFICATION_SUBMITTED]: <IdcardOutlined />,
  [ActivityKinds.ADMIN_ACTION]: <AuditOutlined />,
};

interface ActivityRowProps {
  item: ActivityItem;
  unread?: boolean;
  onNavigate?: () => void;
}

/** One feed line: kind glyph, sentence (names in weight), mono age. */
export function ActivityRow({ item, unread = false, onNavigate }: ActivityRowProps) {
  const sentence = describeActivity(item);
  const urgent = isUrgentItem(item);

  const body = (
    <>
      <span className={styles.glyph} data-kind={item.kind} aria-hidden="true">
        {KIND_ICON[item.kind]}
      </span>
      <span className={styles.sentence}>
        {sentence.parts.map((part, i) => {
          const text = part.isolate ? <Bidi>{part.text}</Bidi> : part.text;
          return part.strong ? (
            <strong key={i} className={styles.strong}>
              {text}
            </strong>
          ) : (
            <span key={i}>{text}</span>
          );
        })}
        {urgent && <span className={`${styles.urgent} slate-caps`}>Urgent</span>}
      </span>
      <span className={styles.meta}>
        <Age at={item.at} className={`${styles.age} slate-caps`} />
        {unread && <span className={styles.unreadDot} role="img" aria-label="Unread" />}
      </span>
    </>
  );

  return sentence.href ? (
    <Link href={sentence.href} className={styles.row} onClick={onNavigate}>
      {body}
    </Link>
  ) : (
    <div className={styles.row}>{body}</div>
  );
}
