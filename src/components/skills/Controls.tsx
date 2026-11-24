'use client';

import { ArrowDownOutlined, ArrowUpOutlined } from '@ant-design/icons';
import { Button, Tooltip } from 'antd';
import type { ReactNode } from 'react';

import styles from './Skills.module.css';

interface ReorderButtonsProps {
  /** What moves, for the accessible names ("Move Swimming up"). */
  label: string;
  index: number;
  count: number;
  disabled?: boolean;
  onMove: (delta: -1 | 1) => void;
}

/** Up/down instead of drag: keyboard- and screen-reader-friendly, no extra dependency. */
export function ReorderButtons({ label, index, count, disabled, onMove }: ReorderButtonsProps) {
  return (
    <span className={styles.reorder}>
      <Button
        type="text"
        size="small"
        icon={<ArrowUpOutlined />}
        aria-label={`Move ${label} up`}
        disabled={disabled || index === 0}
        onClick={() => onMove(-1)}
      />
      <Button
        type="text"
        size="small"
        icon={<ArrowDownOutlined />}
        aria-label={`Move ${label} down`}
        disabled={disabled || index === count - 1}
        onClick={() => onMove(1)}
      />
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
