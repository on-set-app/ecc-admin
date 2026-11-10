'use client';

import { Group } from '@visx/group';
import { ParentSize } from '@visx/responsive';
import { scaleLinear } from '@visx/scale';
import { useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';

import { useChartTheme } from '@/components/charts';
import { splitBetweenSmooth } from '@/components/charts/betweenLines';
import { useReducedMotion } from '@/components/motion';
import { formatBucketLabel } from '@/lib/metricsFormat';
import type { MetricsBucket } from '@/shared';

import styles from './Insights.module.css';
import {
  Axes,
  Crosshair,
  formatCount,
  HatchArea,
  HatchDefs,
  SeriesLine,
  TrendTooltip,
} from './trendParts';

const HEIGHT = 300;
const MARGIN = { top: 16, right: 20, bottom: 34, left: 48 };
/** Past this share of the width the tooltip opens to the left. */
const TOOLTIP_FLIP_AT = 0.62;

export const SERIES_LABELS = { a: 'Applications', b: 'Bookings accepted' } as const;

export interface TrendChartProps {
  bucket: MetricsBucket;
  bucketStarts: readonly string[];
  applications: readonly number[];
  bookings: readonly number[];
  /** Changes when the lines should draw again (the range). */
  drawKey: string;
}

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
  const hatchIds = { a: `trend-hatch-a-${uid}`, b: `trend-hatch-b-${uid}` };

  const onPointerMove = (e: PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round(x.invert(e.clientX - box.left));
    onActive(Math.min(n - 1, Math.max(0, i)));
  };

  const activeX = active !== null ? x(active) : 0;

  return (
    <>
      <svg width={width} height={HEIGHT} aria-hidden="true">
        <HatchDefs ids={hatchIds} theme={theme} />
        <Group left={MARGIN.left} top={MARGIN.top}>
          <Axes
            x={x}
            y={y}
            n={n}
            innerWidth={innerW}
            innerHeight={innerH}
            theme={theme}
            label={label}
          />
          <HatchArea
            segments={segments}
            x={x}
            y={y}
            ids={hatchIds}
            dark={theme.dark}
            drawKey={drawKey}
            reduced={reduced}
          />
          <SeriesLine
            values={applications}
            x={x}
            y={y}
            stroke={theme.ink}
            strokeWidth={2}
            drawKey={`a-${drawKey}`}
            delay={0}
            reduced={reduced}
          />
          <SeriesLine
            values={bookings}
            x={x}
            y={y}
            stroke={theme.accent}
            strokeWidth={2.25}
            drawKey={`b-${drawKey}`}
            delay={0.12}
            reduced={reduced}
          />
          {active !== null && (
            <Crosshair
              cx={activeX}
              ya={y(applications[active])}
              yb={y(bookings[active])}
              innerHeight={innerH}
              theme={theme}
            />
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
        <TrendTooltip
          left={MARGIN.left + activeX}
          top={MARGIN.top + 8}
          flip={activeX > innerW * TOOLTIP_FLIP_AT}
          title={label(active)}
          labels={SERIES_LABELS}
          a={applications[active]}
          b={bookings[active]}
        />
      )}
    </>
  );
}
