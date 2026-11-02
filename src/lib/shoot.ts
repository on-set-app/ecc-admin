import { formatCalendarDate } from './dates';

import { ShootModes, type ProjectView } from '@/shared';

type ShootFields = Pick<ProjectView, 'shootMode' | 'shootDays' | 'shootStart' | 'shootEnd'>;

// Production round 1: a DAYS shoot is exactly its listed days, so showing
// shootStart → shootEnd would claim the days in between too.
export function formatShoot(project: ShootFields): string {
  if (project.shootMode === ShootModes.Days && project.shootDays.length > 0) {
    return project.shootDays.map(formatCalendarDate).join(', ');
  }
  if (!project.shootStart && !project.shootEnd) return '—';
  return `${formatCalendarDate(project.shootStart)} → ${formatCalendarDate(project.shootEnd)}`;
}
