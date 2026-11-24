'use client';

import { ArrowDownOutlined, ArrowUpOutlined } from '@ant-design/icons';
import { Button, Tooltip } from 'antd';
import { useRef, type ReactNode } from 'react';

import styles from './Skills.module.css';

interface ReorderButtonsProps {
  /** What moves, for the accessible names ("Move Swimming up"). */
  label: string;
  index: number;
  count: number;
  /** A write is in flight: arrows stay focusable but ignore presses. */
  busy?: boolean;
  /** Resolves once the move has landed (or failed). */
  onMove: (delta: -1 | 1) => Promise<unknown> | void;
}

type ArrowRef = HTMLButtonElement | HTMLAnchorElement;

/**
 * Up/down instead of drag: keyboard- and screen-reader-friendly, no extra
 * dependency. An arrow that cannot act is aria-disabled, not disabled, so
 * focus stays on it after a move to the top or bottom and during the write;
 * the page announces the new position.
 */
export function ReorderButtons({ label, index, count, busy = false, onMove }: ReorderButtonsProps) {
  const upRef = useRef<ArrowRef>(null);
  const downRef = useRef<ArrowRef>(null);

  const press = async (delta: -1 | 1, inert: boolean) => {
    if (inert) return;
    const pressed = delta === -1 ? upRef.current : downRef.current;
    await onMove(delta);
    // Reordering moves this row's DOM node, which drops focus to <body>.
    // Put it back on the pressed arrow unless the admin went elsewhere.
    const active = document.activeElement;
    if (pressed?.isConnected && (!active || active === document.body)) pressed.focus();
  };

  const arrow = (delta: -1 | 1, atEdge: boolean) => {
    const inert = busy || atEdge;
    return (
      <Button
        ref={delta === -1 ? upRef : downRef}
        type="text"
        size="small"
        icon={delta === -1 ? <ArrowUpOutlined /> : <ArrowDownOutlined />}
        aria-label={`Move ${label} ${delta === -1 ? 'up' : 'down'}`}
        aria-disabled={inert}
        data-inert={inert}
        className={styles.reorderButton}
        onClick={() => void press(delta, inert)}
      />
    );
  };

  return (
    <span className={styles.reorder}>
      {arrow(-1, index === 0)}
      {arrow(1, index === count - 1)}
    </span>
  );
}

/** Arabic label text: right-to-left, Arabic face, isolated from the English around it. */
export function Ar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <bdi lang="ar" dir="rtl" className={`${styles.ar} ${className ?? ''}`}>
      {children}
    </bdi>
  );
}

/** An icon button whose tooltip doubles as its accessible name. */
export function IconAction({
  title,
  icon,
  onClick,
  disabled,
  danger,
  loading,
}: {
  title: string;
  icon: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  loading?: boolean;
}) {
  return (
    <Tooltip title={title}>
      {/* The span keeps the tooltip working while the button is disabled. */}
      <span className={styles.iconAction}>
        <Button
          type="text"
          size="small"
          icon={icon}
          aria-label={title}
          onClick={onClick}
          disabled={disabled}
          danger={danger}
          loading={loading}
        />
      </span>
    </Tooltip>
  );
}
