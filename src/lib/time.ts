// Control Room time display. The team thinks in Cairo time (PLATFORM_TIMEZONE
// on the backend), whatever zone the operator's laptop is in.

export const PLATFORM_TIMEZONE = 'Africa/Cairo';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;
/** Up to this many hours an age reads in hours (an SLA is 24–48 h). */
const HOURS_DISPLAY_LIMIT = 48;
const DAYS_DISPLAY_LIMIT = 14;

const cairoClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: PLATFORM_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const cairoDay = new Intl.DateTimeFormat('en-GB', {
  timeZone: PLATFORM_TIMEZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

/** "08:42" in Cairo. */
export function formatCairoTime(epochMs: number): string {
  return cairoClock.format(epochMs);
}

/** "TUE 10 NOV" in Cairo — a slate date. */
export function formatCairoDaySlate(epochMs: number): string {
  return cairoDay.format(epochMs).replace(',', '').toUpperCase();
}

/**
 * Compact age for slate data: NOW, 12M, 5H (up to 48 h, so an SLA breach
 * reads in hours), 3D, 6W. Future instants (clock skew) read as NOW.
 */
export function formatAge(fromIso: string | number, nowMs: number): string {
  const from = typeof fromIso === 'number' ? fromIso : Date.parse(fromIso);
  if (!Number.isFinite(from)) return '—';
  const elapsed = nowMs - from;
  if (elapsed < MINUTE_MS) return 'NOW';
  if (elapsed < HOUR_MS) return `${Math.floor(elapsed / MINUTE_MS)}M`;
  if (elapsed < HOURS_DISPLAY_LIMIT * HOUR_MS) return `${Math.floor(elapsed / HOUR_MS)}H`;
  if (elapsed < DAYS_DISPLAY_LIMIT * DAY_MS) return `${Math.floor(elapsed / DAY_MS)}D`;
  return `${Math.floor(elapsed / WEEK_MS)}W`;
}
