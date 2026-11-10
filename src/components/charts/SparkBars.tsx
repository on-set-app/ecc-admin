'use client';

import { scaleBand, scaleLinear } from '@visx/scale';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';

import { EASE_OUT, useReducedMotion } from '@/components/motion';

import { CHART_VARS } from './chartTheme';

// Mini bar series for KPI tiles. Bars grow in sequence on mount; later value
// changes glide to the new height with no stagger (a poll never replays the
// entrance). The last bar(s) carry the emphasis colour.

/** Virtual drawing size; the SVG stretches to its box (square bars survive that). */
const VIEW_WIDTH = 120;
const BAR_GROW_SECONDS = 0.42;
const BAR_STAGGER_SECONDS = 0.035;
/** Zero-value days still show a hairline stub so the rhythm reads. */
const MIN_BAR_HEIGHT = 1.5;

export type SparkEmphasis = 'ink' | 'accent';

interface SparkBarsProps {
  values: readonly number[];
  height?: number;
  /** How many trailing bars carry the emphasis colour (default 1). */
  emphasizeLast?: number;
  emphasis?: SparkEmphasis;
  /** Bar gap as a fraction of the band (0–1). */
  padding?: number;
  ariaLabel?: string;
  className?: string;
}

export function SparkBars({
  values,
  height = 36,
  emphasizeLast = 1,
  emphasis = 'ink',
  padding = 0.28,
  ariaLabel,
  className,
}: SparkBarsProps) {
  const reduced = useReducedMotion();
  const [entered, setEntered] = useState(false);
  const entranceMs = (BAR_GROW_SECONDS + values.length * BAR_STAGGER_SECONDS) * 1000;

  useEffect(() => {
    const id = window.setTimeout(() => setEntered(true), entranceMs);
    return () => window.clearTimeout(id);
    // Entrance only: deliberately not re-armed when values change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const x = scaleBand<number>({
    domain: values.map((_, i) => i),
    range: [0, VIEW_WIDTH],
    paddingInner: padding,
  });
  const max = Math.max(0, ...values);
  const y = scaleLinear<number>({ domain: [0, max || 1], range: [height, 0] });
  const emphasisFill = emphasis === 'accent' ? CHART_VARS.accent : CHART_VARS.ink;
  const firstEmphasized = values.length - Math.max(0, emphasizeLast);

  return (
    <svg
      className={className}
      width="100%"
      height={height}
      viewBox={`0 0 ${VIEW_WIDTH} ${height}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={ariaLabel ?? `Series: ${values.join(', ')}`}
    >
      {values.map((value, i) => {
        const barHeight = Math.max(MIN_BAR_HEIGHT, height - y(value));
        const barY = height - barHeight;
        const isEmphasized = i >= firstEmphasized;
        return (
          <motion.rect
            key={i}
            x={x(i) ?? 0}
            width={x.bandwidth()}
            initial={reduced ? false : { y: height, height: 0 }}
            animate={{ y: barY, height: barHeight }}
            transition={{
              duration: reduced ? 0 : BAR_GROW_SECONDS,
              ease: EASE_OUT,
              delay: reduced || entered ? 0 : i * BAR_STAGGER_SECONDS,
            }}
            style={{
              fill: value === 0 ? CHART_VARS.grid : isEmphasized ? emphasisFill : CHART_VARS.track,
            }}
          />
        );
      })}
    </svg>
  );
}
