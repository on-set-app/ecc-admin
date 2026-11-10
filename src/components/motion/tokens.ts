import { useReducedMotion as useMotionReducedMotion } from 'motion/react';

// ON-SET motion tokens (tokens.css: --ease-out, --duration-slow) as numbers
// for `motion`. Entrance choreography: fade + 8 px rise, 40 ms apart.

export const EASE_OUT = [0.16, 1, 0.3, 1] as const;
export const ENTRANCE_SECONDS = 0.36;
export const STAGGER_SECONDS = 0.04;
export const RISE_PX = 8;
export const COUNT_UP_SECONDS = 0.6;

/** True when the OS asks for reduced motion. Null-safe (SSR → false). */
export function useReducedMotion(): boolean {
  return useMotionReducedMotion() ?? false;
}
