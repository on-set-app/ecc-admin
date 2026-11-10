// Control Room time display. The team thinks in Cairo time (PLATFORM_TIMEZONE
// on the backend), whatever zone the operator's laptop is in.

export const PLATFORM_TIMEZONE = 'Africa/Cairo';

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
