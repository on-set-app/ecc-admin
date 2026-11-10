'use client';

import { useEffect, useState } from 'react';

const DEFAULT_TICK_MS = 30_000;

/** Wall-clock epoch ms, refreshed every `tickMs` — for relative ages. */
export function useNow(tickMs = DEFAULT_TICK_MS): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), tickMs);
    return () => window.clearInterval(id);
  }, [tickMs]);
  return now;
}
