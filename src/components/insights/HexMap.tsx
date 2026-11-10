'use client';

import { Segmented } from 'antd';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';

import { useChartTheme } from '@/components/charts';
import { mixHex, sequentialColor, textOn } from '@/components/charts/colorScale';
import { EmptyState } from '@/components/metrics/States';
import { EASE_OUT, useReducedMotion } from '@/components/motion';
import type { MetricsGeo, MetricsGeoRow } from '@/shared';
import type { EgyptGovernorate } from '@/shared/taxonomy/egypt';

import { EGYPT_HEX_LAYOUT, hexCenter, hexDistance, hexPoints } from './egyptHexLayout';
import styles from './Insights.module.css';

export const GeoMetrics = {
  TALENT: 'talent',
  PRODUCERS: 'producers',
  LIVE_PROJECTS: 'liveProjects',
} as const satisfies Record<string, keyof Omit<MetricsGeoRow, 'governorate'>>;
export type GeoMetric = (typeof GeoMetrics)[keyof typeof GeoMetrics];

const METRIC_LABELS: Record<GeoMetric, { label: string; noun: (n: number) => string }> = {
  talent: { label: 'Talent', noun: () => 'talent' },
  producers: { label: 'Producers', noun: (n) => (n === 1 ? 'producer' : 'producers') },
  liveProjects: {
    label: 'Live projects',
    noun: (n) => (n === 1 ? 'live project' : 'live projects'),
  },
};

/** Cell circumradius in viewBox units; the SVG scales to its column. */
const CELL = 30;
const GAP = 2.5;
const FILL_SECONDS = 0.45;
const RIPPLE_SECONDS = 0.05;
const TOP_N = 5;
const RIPPLE_ORIGIN = EGYPT_HEX_LAYOUT.Cairo;

const CELLS = (Object.keys(EGYPT_HEX_LAYOUT) as EgyptGovernorate[]).map((governorate) => {
  const cell = EGYPT_HEX_LAYOUT[governorate];
  const c = hexCenter(cell);
  return {
    governorate,
    code: cell.code,
    cx: c.x * CELL,
    cy: c.y * CELL,
    ripple: hexDistance(cell, RIPPLE_ORIGIN),
  };
});
const HALF_W = (Math.sqrt(3) / 2) * CELL;
const MIN_X = Math.min(...CELLS.map((c) => c.cx)) - HALF_W - GAP;
const MAX_X = Math.max(...CELLS.map((c) => c.cx)) + HALF_W + GAP;
const MIN_Y = Math.min(...CELLS.map((c) => c.cy)) - CELL - GAP;
const MAX_Y = Math.max(...CELLS.map((c) => c.cy)) + CELL + GAP;
const VIEW_W = MAX_X - MIN_X;
const VIEW_H = MAX_Y - MIN_Y;

export function HexMap({ geo }: { geo: MetricsGeo }) {
  const [metric, setMetric] = useState<GeoMetric>(GeoMetrics.TALENT);
  const [active, setActive] = useState<EgyptGovernorate | null>(null);
  const [entered, setEntered] = useState(false);
  const theme = useChartTheme();
  const reduced = useReducedMotion();

  useEffect(() => {
    const maxRipple = Math.max(...CELLS.map((c) => c.ripple));
    const id = window.setTimeout(
      () => setEntered(true),
      (FILL_SECONDS + maxRipple * RIPPLE_SECONDS) * 1000,
    );
    return () => window.clearTimeout(id);
  }, []);

  const values = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of geo.rows) map.set(row.governorate, row[metric]);
    return map;
  }, [geo, metric]);
  const max = Math.max(0, ...values.values());
  const total = [...values.values()].reduce((a, b) => a + b, 0);
  // ink → amber: a softened ink for the fewest, amber for the most; empty cells stay on the track.
  const ramp = useMemo(
    () => ({
      empty: theme.track,
      low: mixHex(theme.surface, theme.ink, theme.dark ? 0.5 : 0.62),
      high: theme.accent,
    }),
    [theme],
  );
  const fillFor = (n: number) => sequentialColor(n, max, ramp);
  const noun = METRIC_LABELS[metric].noun;
  const top = [...geo.rows]
    .map((r) => ({ governorate: r.governorate, value: r[metric] }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value || a.governorate.localeCompare(b.governorate))
    .slice(0, TOP_N);

  const activeCell = active ? CELLS.find((c) => c.governorate === active) : null;
  const activeValue = active ? (values.get(active) ?? 0) : 0;

  return (
    <div className={styles.geoLayout}>
      <div className={styles.geoMapCol}>
        <div className={styles.geoMetric}>
          <Segmented<GeoMetric>
            size="small"
            shape="round"
            aria-label="Map metric"
            value={metric}
            onChange={setMetric}
            options={(Object.keys(METRIC_LABELS) as GeoMetric[]).map((value) => ({
              value,
              label: METRIC_LABELS[value].label,
            }))}
          />
        </div>
        <div className={styles.geoMap}>
          <svg
            viewBox={`${MIN_X} ${MIN_Y} ${VIEW_W} ${VIEW_H}`}
            role="list"
            aria-label={`Egypt by governorate: ${METRIC_LABELS[metric].label.toLowerCase()}`}
            className={styles.geoSvg}
          >
            {CELLS.map((cell) => {
              const value = values.get(cell.governorate) ?? 0;
              const fill = fillFor(value);
              const isActive = active === cell.governorate;
              return (
                <g
                  key={cell.governorate}
                  role="listitem"
                  tabIndex={0}
                  data-governorate={cell.governorate}
                  aria-label={`${cell.governorate}: ${value.toLocaleString('en-US')} ${noun(value)}`}
                  className={styles.hex}
                  onPointerEnter={() => setActive(cell.governorate)}
                  onPointerLeave={() => setActive(null)}
                  onFocus={() => setActive(cell.governorate)}
                  onBlur={() => setActive(null)}
                >
                  <motion.polygon
                    points={hexPoints(cell.cx, cell.cy, CELL - GAP)}
                    initial={reduced ? false : { fill: ramp.empty, opacity: 0.4 }}
                    animate={{ fill, opacity: 1 }}
                    transition={{
                      duration: reduced ? 0 : FILL_SECONDS,
                      ease: EASE_OUT,
                      delay: reduced || entered ? 0 : cell.ripple * RIPPLE_SECONDS,
                    }}
                    stroke={isActive ? theme.ink : 'transparent'}
                    strokeWidth={2}
                  />
                  <text
                    x={cell.cx}
                    y={cell.cy}
                    dy="0.35em"
                    textAnchor="middle"
                    className={styles.hexCode}
                    fill={value > 0 ? textOn(fill, '#121212', '#FFFFFF') : theme.tertiary}
                  >
                    {cell.code}
                  </text>
                </g>
              );
            })}
          </svg>
          {activeCell && (
            <div
              className={styles.tooltip}
              data-flip={activeCell.cx - MIN_X > VIEW_W * 0.6}
              style={{
                left: `${((activeCell.cx - MIN_X) / VIEW_W) * 100}%`,
                top: `${((activeCell.cy - MIN_Y + CELL) / VIEW_H) * 100}%`,
              }}
              aria-hidden="true"
            >
              <p className={`${styles.tooltipTitle} slate-caps`}>{activeCell.governorate}</p>
              <p className={styles.tooltipRow}>
                {METRIC_LABELS[metric].label}
                <strong>{activeValue.toLocaleString('en-US')}</strong>
              </p>
              {total > 0 && (
                <p className={`${styles.tooltipRow} ${styles.tooltipGap}`}>
                  Share
                  <strong>{Math.round((activeValue / total) * 100)}%</strong>
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className={styles.geoSide}>
        <div className={styles.legend}>
          <span className="slate-caps">Fewer</span>
          <span
            className={styles.legendRamp}
            style={{
              background: `linear-gradient(90deg, ${ramp.low}, ${sequentialColor(1, 4, ramp)}, ${ramp.high})`,
            }}
          />
          <span className="slate-caps">More</span>
          <span className={`${styles.legendRange} slate-caps`}>
            <span>0</span>
            <span>{max.toLocaleString('en-US')}</span>
          </span>
        </div>

        <p className={`${styles.topTitle} slate-caps`}>Top {TOP_N}</p>
        {top.length === 0 ? (
          <EmptyState>
            No {METRIC_LABELS[metric].label.toLowerCase()} with a governorate yet.
          </EmptyState>
        ) : (
          <ol className={styles.topList}>
            {top.map((row, i) => (
              <li key={row.governorate} className={styles.topRow}>
                <span className={`${styles.topRank} slate-caps`}>
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className={styles.topName}>{row.governorate}</span>
                <span className={styles.topValue}>{row.value.toLocaleString('en-US')}</span>
                <span className={`${styles.topShare} slate-caps`}>
                  {total > 0 ? `${Math.round((row.value / total) * 100)}%` : ''}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
