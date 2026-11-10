// The one duration formatter. Explicit units ("12 min", "5.4 h", "3 d") —
// a bare "1M" reads as a million or a month.

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;

/** Durations below this many hours show one decimal (5.4 h). */
const DECIMAL_HOURS_BELOW = 10;
/** Up to this many hours a duration or age stays in hours (SLAs are 24–48 h). */
const HOURS_UP_TO = 48;
const DECIMAL_DAYS_BELOW = 10;
const DAYS_UP_TO = 14;

const oneDecimal = (n: number): string => String(Number(n.toFixed(1)));

/** A span in hours: "<1 min", "12 min", "5.4 h", "26 h", "3.3 d", "12 d". Dash for none. */
export function formatDuration(hours: number | null): string {
  if (hours === null || !Number.isFinite(hours) || hours < 0) return '—';
  const minutes = hours * 60;
  if (minutes < 1) return '<1 min';
  if (minutes < 60) return `${Math.round(minutes)} min`;
  if (hours < DECIMAL_HOURS_BELOW) return `${oneDecimal(hours)} h`;
  if (hours < HOURS_UP_TO) return `${Math.round(hours)} h`;
  const days = hours / 24;
  return days < DECIMAL_DAYS_BELOW ? `${oneDecimal(days)} d` : `${Math.round(days)} d`;
}

/**
 * Whole-unit age of an instant for slate data: "now", "12 min", "31 h" (to
 * 48 h, so an SLA breach reads in hours), "8 d", "6 w". Clock skew → "now".
 */
export function formatAge(from: string | number, nowMs: number): string {
  const at = typeof from === 'number' ? from : Date.parse(from);
  if (!Number.isFinite(at)) return '—';
  const elapsed = nowMs - at;
  if (elapsed < MINUTE_MS) return 'now';
  if (elapsed < HOUR_MS) return `${Math.floor(elapsed / MINUTE_MS)} min`;
  if (elapsed < HOURS_UP_TO * HOUR_MS) return `${Math.floor(elapsed / HOUR_MS)} h`;
  if (elapsed < DAYS_UP_TO * DAY_MS) return `${Math.floor(elapsed / DAY_MS)} d`;
  return `${Math.floor(elapsed / WEEK_MS)} w`;
}

/** Axis tick in hours: "0 h", "12 h". */
export const formatHourTick = (hours: number): string => `${hours} h`;
