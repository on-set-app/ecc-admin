'use client';

import { motion } from 'motion/react';
import { memo, useCallback, useMemo, useRef, useState, type KeyboardEvent } from 'react';

import { useChartTheme } from '@/components/charts';
import { mixHex, sequentialColor } from '@/components/charts/colorScale';
import { EmptyState } from '@/components/metrics/States';
import { EASE_OUT, useReducedMotion } from '@/components/motion';
import type { MetricsRange } from '@/shared';

import styles from './Team.module.css';
import {
  HEATMAP_DAYS,
  HEATMAP_HOUR_LABEL_EVERY,
  HEATMAP_HOURS,
  heatmapCellLabel,
  heatmapMax,
  hourLabel,
  summarizeHeatmap,
} from './teamHelpers';

const COLUMN_STAGGER_SECONDS = 0.022;
const FADE_SECONDS = 0.3;
const HOURS = Array.from({ length: HEATMAP_HOURS }, (_, h) => h);

interface Cell {
  row: number;
  hour: number;
}

interface DecisionHeatmapProps {
  heatmap: readonly (readonly number[])[];
  range: MetricsRange;
}

/**
 * Decisions by Cairo weekday × hour. One tab stop (a roving-focus grid):
 * arrow keys move between cells and the focused cell shows its tooltip.
 */
export function DecisionHeatmap({ heatmap, range }: DecisionHeatmapProps) {
  const theme = useChartTheme();
  const reduced = useReducedMotion();
  const [active, setActive] = useState<Cell | null>(null);
  const [focusCell, setFocusCell] = useState<Cell>({ row: 0, hour: 9 });
  const gridRef = useRef<HTMLDivElement>(null);
  const max = heatmapMax(heatmap);
  const summary = summarizeHeatmap(heatmap);
  const ramp = useMemo(
    () => ({
      empty: theme.track,
      low: mixHex(theme.surface, theme.ink, 0.22),
      high: theme.ink,
    }),
    [theme],
  );

  const focus = (cell: Cell) => {
    setFocusCell(cell);
    setActive(cell);
    gridRef.current
      ?.querySelector<HTMLElement>(`[data-cell="${cell.row}-${cell.hour}"]`)
      ?.focus({ preventScroll: true });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, Cell> = {
      ArrowRight: { row: focusCell.row, hour: Math.min(HEATMAP_HOURS - 1, focusCell.hour + 1) },
      ArrowLeft: { row: focusCell.row, hour: Math.max(0, focusCell.hour - 1) },
      ArrowDown: {
        row: Math.min(HEATMAP_DAYS.length - 1, focusCell.row + 1),
        hour: focusCell.hour,
      },
      ArrowUp: { row: Math.max(0, focusCell.row - 1), hour: focusCell.hour },
      Home: { row: focusCell.row, hour: 0 },
      End: { row: focusCell.row, hour: HEATMAP_HOURS - 1 },
    };
    const next = moves[e.key];
    if (!next) return;
    e.preventDefault();
    focus(next);
  };

  // The colour matrix depends on data and theme only — not on hover.
  const colors = useMemo(
    () =>
      HEATMAP_DAYS.map((_, row) =>
        HOURS.map((hour) => sequentialColor(heatmap[row]?.[hour] ?? 0, max, ramp)),
      ),
    [heatmap, max, ramp],
  );
  const onEnter = useCallback((row: number, hour: number) => setActive({ row, hour }), []);
  const onFocusCell = useCallback((row: number, hour: number) => {
    setFocusCell({ row, hour });
    setActive({ row, hour });
  }, []);
  const onLeave = useCallback(() => setActive(null), []);

  const activeValue = active ? (heatmap[active.row]?.[active.hour] ?? 0) : 0;

  return (
    <div className={styles.heat}>
      <div className={styles.heatFrame}>
        <div className={styles.heatHours} aria-hidden="true">
          <span />
          {HOURS.map((h) => (
            <span key={h} className="slate-caps">
              {h % HEATMAP_HOUR_LABEL_EVERY === 0 ? String(h).padStart(2, '0') : ''}
            </span>
          ))}
        </div>

        <div
          ref={gridRef}
          role="grid"
          aria-label="Admin decisions by weekday and hour, Cairo time"
          aria-rowcount={HEATMAP_DAYS.length}
          aria-colcount={HEATMAP_HOURS}
          className={styles.heatGrid}
          onKeyDown={onKeyDown}
          onPointerLeave={() => setActive(null)}
          key={range}
        >
          {HEATMAP_DAYS.map((day, row) => (
            <div key={day} role="row" className={styles.heatRow}>
              <span role="rowheader" className={`${styles.heatDay} slate-caps`}>
                {day}
              </span>
              {HOURS.map((hour) => (
                <HeatCell
                  key={hour}
                  row={row}
                  hour={hour}
                  value={heatmap[row]?.[hour] ?? 0}
                  color={colors[row][hour]}
                  focusStop={focusCell.row === row && focusCell.hour === hour}
                  active={active?.row === row && active.hour === hour}
                  reduced={reduced}
                  onEnter={onEnter}
                  onFocusCell={onFocusCell}
                  onLeave={onLeave}
                />
              ))}
            </div>
          ))}
        </div>

        {active && (
          <div
            className={styles.heatTooltip}
            data-flip={active.hour > HEATMAP_HOURS * 0.7}
            style={{
              ['--col' as string]: active.hour,
              ['--row' as string]: active.row,
            }}
            aria-hidden="true"
          >
            {heatmapCellLabel(active.row, active.hour, activeValue)}
          </div>
        )}
      </div>

      <div className={styles.heatFoot}>
        {summary.peak ? (
          <p className={styles.heatPeak}>
            Busiest:{' '}
            <strong>
              {HEATMAP_DAYS[summary.peak.row]} {hourLabel(summary.peak.hour)}
            </strong>{' '}
            · {summary.total.toLocaleString('en-US')} decisions in range
          </p>
        ) : (
          <EmptyState>No admin decisions in this range.</EmptyState>
        )}
        <span className={styles.heatLegend} aria-hidden="true">
          <span className="slate-caps">0</span>
          <span
            className={styles.heatLegendRamp}
            style={{
              background: `linear-gradient(90deg, ${ramp.empty}, ${ramp.low}, ${ramp.high})`,
            }}
          />
          <span className="slate-caps">{max}</span>
        </span>
      </div>
    </div>
  );
}

interface HeatCellProps {
  row: number;
  hour: number;
  value: number;
  color: string;
  focusStop: boolean;
  active: boolean;
  reduced: boolean;
  onEnter: (row: number, hour: number) => void;
  onFocusCell: (row: number, hour: number) => void;
  onLeave: () => void;
}

/** One hour of one weekday. Memoised: a hover re-renders the two cells that change, not 168. */
const HeatCell = memo(function HeatCell({
  row,
  hour,
  value,
  color,
  focusStop,
  active,
  reduced,
  onEnter,
  onFocusCell,
  onLeave,
}: HeatCellProps) {
  return (
    <motion.div
      role="gridcell"
      tabIndex={focusStop ? 0 : -1}
      data-cell={`${row}-${hour}`}
      data-active={active}
      aria-label={heatmapCellLabel(row, hour, value)}
      className={styles.heatCell}
      style={{ backgroundColor: color }}
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{
        duration: reduced ? 0 : FADE_SECONDS,
        ease: EASE_OUT,
        delay: reduced ? 0 : hour * COLUMN_STAGGER_SECONDS,
      }}
      onPointerEnter={() => onEnter(row, hour)}
      onFocus={() => onFocusCell(row, hour)}
      onBlur={onLeave}
    />
  );
});
