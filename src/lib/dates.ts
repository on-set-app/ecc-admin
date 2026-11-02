import { format } from 'date-fns';

// QA 2026-11-02: a date of birth is a calendar date stored at UTC midnight.
// Formatting it as a timestamp in the browser's zone showed "5 May 1995
// 03:00" (or the previous day west of UTC). Read the Y-M-D part only.
const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})/;
export const CALENDAR_DATE_FMT = 'd MMM yyyy';
export const DATE_TIME_FMT = 'd MMM yyyy HH:mm';

export function formatCalendarDate(value: string | null | undefined): string {
  const match = value ? CALENDAR_DATE.exec(value) : null;
  if (!match) return '—';
  const [, y, m, d] = match;
  return format(new Date(Number(y), Number(m) - 1, Number(d)), CALENDAR_DATE_FMT);
}

export function formatDateTime(value: string | null | undefined): string {
  return value ? format(new Date(value), DATE_TIME_FMT) : '—';
}
