'use client';

import { curveLinear, curveMonotoneX } from '@visx/curve';
import { Group } from '@visx/group';
import { PatternLines } from '@visx/pattern';
import { ParentSize } from '@visx/responsive';
import { scaleLinear } from '@visx/scale';
import { Area, LinePath } from '@visx/shape';
import { motion } from 'motion/react';
import { useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';

import { AXIS_LABEL_STYLE, useChartTheme } from '@/components/charts';
import { splitBetweenSmooth } from '@/components/charts/betweenLines';
import { EASE_OUT, useReducedMotion } from '@/components/motion';
import { formatBucketLabel } from '@/lib/metricsFormat';
import type { MetricsBucket } from '@/shared';

import styles from './Insights.module.css';

const HEIGHT = 300;
const MARGIN = { top: 16, right: 20, bottom: 34, left: 48 };
const DRAW_SECONDS = 0.9;
/** Room each x-axis label needs (mono 10 px, "28 OCT"). */
const X_LABEL_MIN_SPACING = 84;
const X_LABEL_MAX = 7;
const Y_TICKS = 4;

export const SERIES_LABELS = { a: 'Applications', b: 'Bookings accepted' } as const;

export interface TrendChartProps {
  bucket: MetricsBucket;
  bucketStarts: readonly string[];
  applications: readonly number[];
  bookings: readonly number[];
  /** Changes when the lines should draw again (the range). */
  drawKey: string;
}

const formatCount = (n: number) => Math.round(n).toLocaleString('en-US');

export function TrendChart(props: TrendChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const n = Math.min(props.applications.length, props.bookings.length);
  const label = (i: number) => formatBucketLabel(props.bucketStarts[i] ?? '', props.bucket);
  const describe = (i: number) =>
    `${label(i)}: ${formatCount(props.applications[i])} applications, ${formatCount(
      props.bookings[i],
    )} bookings accepted, gap ${formatCount(props.applications[i] - props.bookings[i])}`;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (n === 0) return;
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (e.key === 'Home') setActive(0);
    else if (e.key === 'End') setActive(n - 1);
    else if (step) setActive((i) => Math.min(n - 1, Math.max(0, (i ?? n - 1) + step)));
    else return;
    e.preventDefault();
  };

  return (
    <div className={styles.trend}>
      <div
        className={styles.trendFrame}
        tabIndex={0}
        role="group"
        aria-label="Applications vs bookings accepted chart. Use the arrow keys to read each bucket."
        onKeyDown={onKeyDown}
        onFocus={() => setActive((i) => i ?? n - 1)}
        onBlur={() => setActive(null)}
        style={{ height: HEIGHT }}
      >
        <ParentSize debounceTime={60}>
          {({ width }) =>
            width > 0 ? (
              <TrendSvg
                {...props}
                width={width}
                active={active}
                onActive={setActive}
                label={label}
              />
            ) : null
          }
        </ParentSize>
      </div>
      <p className="sr-only" aria-live="polite">
        {active !== null ? describe(active) : ''}
      </p>
      <div className="sr-only">
        <table>
          <caption>Applications and bookings accepted per bucket</caption>
          <thead>
            <tr>
              <th scope="col">Bucket starting</th>
              <th scope="col">{SERIES_LABELS.a}</th>
              <th scope="col">{SERIES_LABELS.b}</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: n }, (_, i) => (
              <tr key={i}>
                <th scope="row">{props.bucketStarts[i]}</th>
                <td>{props.applications[i]}</td>
                <td>{props.bookings[i]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface TrendSvgProps extends TrendChartProps {
  width: number;
  active: number | null;
  onActive: (i: number | null) => void;
  label: (i: number) => string;
}

function TrendSvg({
  width,
  applications,
  bookings,
  drawKey,
  active,
  onActive,
  label,
}: TrendSvgProps) {
  const theme = useChartTheme();
  const reduced = useReducedMotion();
  const uid = useId().replace(/:/g, '');
  const n = Math.min(applications.length, bookings.length);
  const innerW = Math.max(0, width - MARGIN.left - MARGIN.right);
  const innerH = HEIGHT - MARGIN.top - MARGIN.bottom;

  const x = useMemo(
    () => scaleLinear<number>({ domain: [0, Math.max(1, n - 1)], range: [0, innerW] }),
    [n, innerW],
  );
  const y = useMemo(() => {
    const max = Math.max(1, ...applications, ...bookings);
    return scaleLinear<number>({ domain: [0, max], range: [innerH, 0], nice: true });
  }, [applications, bookings, innerH]);
  // The hatch follows the same monotone curve as the lines (sampled densely,
  // drawn linear), so it meets them at every crossing.
  const segments = useMemo(
    () => splitBetweenSmooth(applications, bookings),
    [applications, bookings],
  );

  const labelTarget = Math.max(2, Math.min(X_LABEL_MAX, Math.floor(innerW / X_LABEL_MIN_SPACING)));
  const step = Math.max(1, Math.ceil(n / labelTarget));
  const xTicks = Array.from({ length: n }, (_, i) => i).filter(
    (i) => i % step === 0 || i === n - 1,
  );
  // Drop a label that would collide with the always-shown last one.
  const xLabels = xTicks.filter((i) => i === n - 1 || n - 1 - i >= step / 2);

  const hatchA = `trend-hatch-a-${uid}`;
  const hatchB = `trend-hatch-b-${uid}`;
  const indices = Array.from({ length: n }, (_, i) => i);

  const onPointerMove = (e: PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round(x.invert(e.clientX - box.left));
    onActive(Math.min(n - 1, Math.max(0, i)));
  };

  const drawn = reduced ? false : { pathLength: 0 };
  const drawTransition = { duration: reduced ? 0 : DRAW_SECONDS, ease: EASE_OUT };

  const activeX = active !== null ? x(active) : 0;
  const tooltipLeft = MARGIN.left + activeX;
  const flip = activeX > innerW * 0.62;

  return (
    <>
      <svg width={width} height={HEIGHT} aria-hidden="true">
        <PatternLines
          id={hatchA}
          height={6}
          width={6}
          stroke={theme.ink}
          strokeWidth={1}
          orientation={['diagonal']}
        />
        <PatternLines
          id={hatchB}
          height={6}
          width={6}
          stroke={theme.accent}
          strokeWidth={1.2}
          orientation={['diagonal']}
        />
        <Group left={MARGIN.left} top={MARGIN.top}>
          {y.ticks(Y_TICKS).map((t) => (
            <g key={t}>
              <line x1={0} x2={innerW} y1={y(t)} y2={y(t)} stroke={theme.grid} strokeWidth={1} />
              <text x={-10} y={y(t)} dy="0.32em" textAnchor="end" style={AXIS_LABEL_STYLE}>
                {formatCount(t)}
              </text>
            </g>
          ))}
          {xLabels.map((i) => (
            <text
              key={i}
              x={x(i)}
              y={innerH + 22}
              textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}
              style={AXIS_LABEL_STYLE}
            >
              {label(i)}
            </text>
          ))}

          <motion.g
            key={`area-${drawKey}`}
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: theme.dark ? 0.32 : 0.4 }}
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
                fill={`url(#${segment.upper === 'a' ? hatchA : hatchB})`}
              />
            ))}
          </motion.g>

          <LinePath
            data={indices}
            x={(i) => x(i)}
            y={(i) => y(applications[i])}
            curve={curveMonotoneX}
          >
            {({ path }) => (
              <motion.path
                key={`a-${drawKey}`}
                d={path(indices) ?? ''}
                fill="none"
                stroke={theme.ink}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                initial={drawn}
                animate={{ pathLength: 1 }}
                transition={drawTransition}
              />
            )}
          </LinePath>
          <LinePath data={indices} x={(i) => x(i)} y={(i) => y(bookings[i])} curve={curveMonotoneX}>
            {({ path }) => (
              <motion.path
                key={`b-${drawKey}`}
                d={path(indices) ?? ''}
                fill="none"
                stroke={theme.accent}
                strokeWidth={2.25}
                strokeLinejoin="round"
                strokeLinecap="round"
                initial={drawn}
                animate={{ pathLength: 1 }}
                transition={{ ...drawTransition, delay: reduced ? 0 : 0.12 }}
              />
            )}
          </LinePath>

          {active !== null && (
            <g pointerEvents="none">
              <line
                x1={activeX}
                x2={activeX}
                y1={0}
                y2={innerH}
                stroke={theme.secondary}
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <circle cx={activeX} cy={y(applications[active])} r={4.5} fill={theme.ink} />
              <circle
                cx={activeX}
                cy={y(bookings[active])}
                r={4.5}
                fill={theme.accent}
                stroke={theme.surface}
                strokeWidth={1.5}
              />
            </g>
          )}

          <rect
            width={innerW}
            height={innerH}
            fill="transparent"
            onPointerMove={onPointerMove}
            onPointerLeave={() => onActive(null)}
          />
        </Group>
      </svg>

      {active !== null && (
        <div
          className={styles.tooltip}
          data-flip={flip}
          style={{ left: tooltipLeft, top: MARGIN.top + 8 }}
          aria-hidden="true"
        >
          <p className={`${styles.tooltipTitle} slate-caps`}>{label(active)}</p>
          <p className={styles.tooltipRow}>
            <span className={styles.swatch} data-series="a" />
            {SERIES_LABELS.a}
            <strong>{formatCount(applications[active])}</strong>
          </p>
          <p className={styles.tooltipRow}>
            <span className={styles.swatch} data-series="b" />
            {SERIES_LABELS.b}
            <strong>{formatCount(bookings[active])}</strong>
          </p>
          <p className={`${styles.tooltipRow} ${styles.tooltipGap}`}>
            Gap
            <strong>{formatCount(applications[active] - bookings[active])}</strong>
          </p>
        </div>
      )}
    </>
  );
}
