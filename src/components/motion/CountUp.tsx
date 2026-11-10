'use client';

import { animate } from 'motion/react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';

import { COUNT_UP_SECONDS, EASE_OUT, useReducedMotion } from './tokens';

export const formatInteger = (n: number): string => Math.round(n).toLocaleString('en-US');

interface CountUpProps {
  value: number;
  format?: (n: number) => string;
  /** Count up from zero the first time it appears (default true). */
  animateOnMount?: boolean;
  duration?: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * A number that rolls to its new value — only when the value actually
 * changes (and once on first appearance). A poll returning the same number
 * does nothing. Reduced motion: the value is shown instantly.
 */
export function CountUp({
  value,
  format = formatInteger,
  animateOnMount = true,
  duration = COUNT_UP_SECONDS,
  className,
  style,
}: CountUpProps) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(() => (animateOnMount ? 0 : value));
  /** The number currently on screen (null before the first effect). */
  const shown = useRef<number | null>(null);

  useEffect(() => {
    if (reduced) {
      shown.current = value;
      return;
    }
    const start = shown.current ?? (animateOnMount ? 0 : value);
    if (start === value) {
      shown.current = value;
      return;
    }
    const controls = animate(start, value, {
      duration,
      ease: EASE_OUT,
      onUpdate: (latest) => {
        shown.current = latest;
        setDisplay(latest);
      },
    });
    return () => controls.stop();
  }, [value, reduced, duration, animateOnMount]);

  return (
    <span className={className} style={{ fontVariantNumeric: 'tabular-nums', ...style }}>
      {format(reduced ? value : display)}
    </span>
  );
}
