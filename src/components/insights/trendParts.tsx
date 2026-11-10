'use client';

import { curveLinear, curveMonotoneX } from '@visx/curve';
import { PatternLines } from '@visx/pattern';
import type { ScaleLinear } from 'd3-scale';
import { Area, LinePath } from '@visx/shape';
import { motion } from 'motion/react';

import { AXIS_LABEL_STYLE, type ChartTheme } from '@/components/charts';
import type { BetweenSegment } from '@/components/charts/betweenLines';
import { EASE_OUT } from '@/components/motion';

import styles from './Insights.module.css';

// The pieces of the Applications vs bookings chart. TrendChart composes them.

export type Scale = ScaleLinear<number, number>;

export const DRAW_SECONDS = 0.9;
/** Room each x-axis label needs (mono 10 px, "28 OCT"). */
const X_LABEL_MIN_SPACING = 84;
const X_LABEL_MAX = 7;
const Y_TICKS = 4;

export const formatCount = (n: number) => Math.round(n).toLocaleString('en-US');

/** Which bucket indices get an x label at this width (always the last one, no collisions). */
export function xAxisLabelIndices(n: number, innerWidth: number): number[] {
  const target = Math.max(2, Math.min(X_LABEL_MAX, Math.floor(innerWidth / X_LABEL_MIN_SPACING)));
  const step = Math.max(1, Math.ceil(n / target));
  return Array.from({ length: n }, (_, i) => i)
    .filter((i) => i % step === 0 || i === n - 1)
    .filter((i) => i === n - 1 || n - 1 - i >= step / 2);
}

export function HatchDefs({ ids, theme }: { ids: { a: string; b: string }; theme: ChartTheme }) {
  return (
    <>
      <PatternLines
        id={ids.a}
        height={6}
        width={6}
        stroke={theme.ink}
        strokeWidth={1}
        orientation={['diagonal']}
      />
      <PatternLines
        id={ids.b}
        height={6}
        width={6}
        stroke={theme.accent}
        strokeWidth={1.2}
        orientation={['diagonal']}
      />
    </>
  );
}

interface AxesProps {
  x: Scale;
  y: Scale;
  n: number;
  innerWidth: number;
  innerHeight: number;
  theme: ChartTheme;
  label: (i: number) => string;
}

export function Axes({ x, y, n, innerWidth, innerHeight, theme, label }: AxesProps) {
  return (
    <>
      {y.ticks(Y_TICKS).map((t) => (
        <g key={t}>
          <line x1={0} x2={innerWidth} y1={y(t)} y2={y(t)} stroke={theme.grid} strokeWidth={1} />
          <text x={-10} y={y(t)} dy="0.32em" textAnchor="end" style={AXIS_LABEL_STYLE}>
            {formatCount(t)}
          </text>
        </g>
      ))}
      {xAxisLabelIndices(n, innerWidth).map((i) => (
        <text
          key={i}
          x={x(i)}
          y={innerHeight + 22}
          textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}
          style={AXIS_LABEL_STYLE}
        >
          {label(i)}
        </text>
      ))}
    </>
  );
}

interface HatchAreaProps {
  segments: readonly BetweenSegment[];
  x: Scale;
  y: Scale;
  ids: { a: string; b: string };
  dark: boolean;
  drawKey: string;
  reduced: boolean;
}

/** The hatched space between the lines; its colour follows the series on top. */
export function HatchArea({ segments, x, y, ids, dark, drawKey, reduced }: HatchAreaProps) {
  return (
    <motion.g
      key={`area-${drawKey}`}
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: dark ? 0.32 : 0.4 }}
      transition={{ duration: 0.5, delay: reduced ? 0 : DRAW_SECONDS * 0.6 }}
    >
      {segments.map((segment, i) => (
        <Area
          key={i}
          data={segment.points}
          x={(p) => x(p.x)}
          y0={(p) => y(p.a)}
          y1={(p) => y(p.b)}
          curve={curveLinear}
          fill={`url(#${segment.upper === 'a' ? ids.a : ids.b})`}
        />
      ))}
    </motion.g>
  );
}

interface SeriesLineProps {
  values: readonly number[];
  x: Scale;
  y: Scale;
  stroke: string;
  strokeWidth: number;
  drawKey: string;
  delay: number;
  reduced: boolean;
}

/** One smooth series that draws itself (pathLength) when `drawKey` changes. */
export function SeriesLine({
  values,
  x,
  y,
  stroke,
  strokeWidth,
  drawKey,
  delay,
  reduced,
}: SeriesLineProps) {
  const indices = values.map((_, i) => i);
  return (
    <LinePath data={indices} x={(i) => x(i)} y={(i) => y(values[i])} curve={curveMonotoneX}>
      {({ path }) => (
        <motion.path
          key={drawKey}
          d={path(indices) ?? ''}
          fill="none"
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          strokeLinecap="round"
          initial={reduced ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{
            duration: reduced ? 0 : DRAW_SECONDS,
            ease: EASE_OUT,
            delay: reduced ? 0 : delay,
          }}
        />
      )}
    </LinePath>
  );
}

interface CrosshairProps {
  cx: number;
  ya: number;
  yb: number;
  innerHeight: number;
  theme: ChartTheme;
}

export function Crosshair({ cx, ya, yb, innerHeight, theme }: CrosshairProps) {
  return (
    <g pointerEvents="none">
      <line
        x1={cx}
        x2={cx}
        y1={0}
        y2={innerHeight}
        stroke={theme.secondary}
        strokeWidth={1}
        strokeDasharray="3 3"
      />
      <circle cx={cx} cy={ya} r={4.5} fill={theme.ink} />
      <circle
        cx={cx}
        cy={yb}
        r={4.5}
        fill={theme.accent}
        stroke={theme.surface}
        strokeWidth={1.5}
      />
    </g>
  );
}

interface TooltipProps {
  left: number;
  top: number;
  flip: boolean;
  title: string;
  labels: { a: string; b: string };
  a: number;
  b: number;
}

export function TrendTooltip({ left, top, flip, title, labels, a, b }: TooltipProps) {
  return (
    <div className={styles.tooltip} data-flip={flip} style={{ left, top }} aria-hidden="true">
      <p className={`${styles.tooltipTitle} slate-caps`}>{title}</p>
      <p className={styles.tooltipRow}>
        <span className={styles.swatch} data-series="a" />
        {labels.a}
        <strong>{formatCount(a)}</strong>
      </p>
      <p className={styles.tooltipRow}>
        <span className={styles.swatch} data-series="b" />
        {labels.b}
        <strong>{formatCount(b)}</strong>
      </p>
      <p className={`${styles.tooltipRow} ${styles.tooltipGap}`}>
        Gap
        <strong>{formatCount(a - b)}</strong>
      </p>
    </div>
  );
}
