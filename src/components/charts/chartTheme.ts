'use client';

import { useMemo } from 'react';

import { useResolvedTheme } from '@/stores/theme';
import { ON_SET_PALETTE } from '@/theme/antdTheme';

// =============================================================================
// Chart colours. SVG marks should use CHART_VARS (live CSS variables, so a
// theme switch repaints without a re-render). Anything that needs a real
// colour value — interpolated scales, gradient stops computed in JS — uses
// useChartTheme(), which resolves the same tokens for the current theme.
// =============================================================================

export const CHART_VARS = {
  ink: 'var(--text-primary)',
  secondary: 'var(--text-secondary)',
  tertiary: 'var(--text-tertiary)',
  grid: 'var(--border)',
  track: 'var(--chip)',
  surface: 'var(--surface)',
  bg: 'var(--bg)',
  accent: 'var(--accent)',
  accentSoft: 'var(--accent-soft)',
  tally: 'var(--tally)',
  success: 'var(--success)',
  fontMono: 'var(--font-mono)',
  fontDisplay: 'var(--font-display)',
} as const satisfies Record<string, string>;

export interface ChartTheme {
  ink: string;
  secondary: string;
  tertiary: string;
  grid: string;
  track: string;
  surface: string;
  bg: string;
  accent: string;
  accentSoft: string;
  tally: string;
  success: string;
  dark: boolean;
}

const TALLY = '#E5484D';

export function chartThemeFor(resolved: 'light' | 'dark'): ChartTheme {
  const p = ON_SET_PALETTE[resolved];
  return {
    ink: p.textPrimary,
    secondary: p.textSecondary,
    tertiary: p.textTertiary,
    grid: p.border,
    track: p.chip,
    surface: p.surface,
    bg: p.bg,
    accent: p.accent,
    accentSoft: p.accentSoft,
    tally: TALLY,
    success: p.success,
    dark: resolved === 'dark',
  };
}

export function useChartTheme(): ChartTheme {
  const resolved = useResolvedTheme();
  return useMemo(() => chartThemeFor(resolved), [resolved]);
}

/** Axis / tick label style: Plex Mono, uppercase-tracked slate data. */
export const AXIS_LABEL_STYLE = {
  fontFamily: CHART_VARS.fontMono,
  fontSize: 10,
  letterSpacing: '0.08em',
  fill: CHART_VARS.tertiary,
} as const;
