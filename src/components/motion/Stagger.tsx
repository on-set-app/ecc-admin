'use client';

import { motion, type Variants } from 'motion/react';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';

import { EASE_OUT, ENTRANCE_SECONDS, RISE_PX, STAGGER_SECONDS, useReducedMotion } from './tokens';

// Entrance choreography for a group: children fade in and rise 8 px, 40 ms
// apart. It runs once, on mount — a refetch re-renders the same keyed items
// and never replays it. Items mounted later (new keys) animate in on their own.

const containerVariants = (stagger: number, delay: number): Variants => ({
  hidden: {},
  shown: { transition: { staggerChildren: stagger, delayChildren: delay } },
});

const itemVariants = (reduced: boolean): Variants => ({
  hidden: { opacity: 0, y: reduced ? 0 : RISE_PX },
  shown: {
    opacity: 1,
    y: 0,
    transition: { duration: reduced ? 0 : ENTRANCE_SECONDS, ease: EASE_OUT },
  },
});

type DivProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'onAnimationStart' | 'onDrag' | 'onDragStart' | 'onDragEnd'
>;

interface StaggerProps extends DivProps {
  children: ReactNode;
  /** Seconds between children (default 40 ms). */
  stagger?: number;
  /** Seconds before the first child. */
  delay?: number;
  as?: 'div' | 'ul' | 'ol' | 'section';
}

export function Stagger({
  children,
  stagger = STAGGER_SECONDS,
  delay = 0,
  as = 'div',
  ...rest
}: StaggerProps) {
  const reduced = useReducedMotion();
  const Component = motion[as] as typeof motion.div;
  return (
    <Component
      initial="hidden"
      animate="shown"
      variants={containerVariants(reduced ? 0 : stagger, reduced ? 0 : delay)}
      {...rest}
    >
      {children}
    </Component>
  );
}

interface StaggerItemProps extends DivProps {
  children: ReactNode;
  as?: 'div' | 'li' | 'article' | 'section';
}

export function StaggerItem({ children, as = 'div', ...rest }: StaggerItemProps) {
  const reduced = useReducedMotion();
  const Component = motion[as] as typeof motion.div;
  return (
    <Component variants={itemVariants(reduced)} {...rest}>
      {children}
    </Component>
  );
}
